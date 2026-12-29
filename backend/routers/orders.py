import math
import uuid
from datetime import datetime, time, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument

from lib.authz import IN_ENV, current_member, effective_role, require_role
from lib.db import db
from lib.events import event_bus
from models.orders import (
    ADDON_PRICES,
    PORTION_SURCHARGES,
    AdminRiderBonusEntry,
    LoyaltySummary,
    Order,
    OrderAssignIn,
    OrderCreate,
    OrderIssueIn,
    OrderItem,
    OrderPaymentIn,
    OrderStats,
    OrderStatusIn,
    OrderTrackingIn,
    PartnerRegisterIn,
    RiderPayoutSummary,
    VoucherOut,
)
from routers.settings import get_settings

router = APIRouter()

# Who may move an order into which next state — enforced server-side on every request.
ADMIN_FLOW = {
    "placed": {"accepted", "rejected", "cancelled"},
    "accepted": {"preparing", "cancelled"},
    "preparing": {"ready", "cancelled"},
    "ready": {"out_for_delivery"},
    "out_for_delivery": {"reached_location", "delivered"},
    "reached_location": {"delivered"},
}
PARTNER_FLOW = {
    "accepted": {"preparing", "ready", "out_for_delivery"},
    "preparing": {"ready", "out_for_delivery"},
    "ready": {"out_for_delivery"},
    "out_for_delivery": {"reached_location", "delivered"},
    "reached_location": {"delivered"},
}
CUSTOMER_FLOW = {"placed": {"cancelled"}}
ONLINE_UPI = {"upi"}


def _aware(dt: datetime) -> datetime:
    """Motor hands naive datetimes back from BSON — normalise to aware UTC on read."""
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _as_order(doc: dict) -> Order:
    dist = float(doc.get("delivery_distance_km") or 1.5)
    gross = float(doc.get("gross_delivery_fee") or max(25.0, doc.get("delivery_fee", 25.0)))
    net = float(doc.get("rider_net_payout") if doc.get("rider_net_payout") is not None else max(23.0, gross - 2.0))
    clean = {
        k: v
        for k, v in doc.items()
        if k not in ("bonus_reserve", "gross_delivery_fee")
    }
    clean.update({
        "delivery_distance_km": dist,
        "rider_net_payout": round(net, 2),
        "created_at": _aware(doc["created_at"]),
        "updated_at": _aware(doc["updated_at"]),
    })
    return Order(**clean)


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    )
    return round(2 * r * math.asin(min(1.0, math.sqrt(a))), 2)


def _calculate_distance_fee(distance_km: float, settings) -> float:
    d = max(0.0, round(float(distance_km), 2))
    base = float(getattr(settings, "delivery_fee", 25.0) or 25.0)
    limit = float(getattr(settings, "free_km_limit", 2.0) or 2.0)
    per_km = float(getattr(settings, "per_km_fee", 10.0) or 10.0)
    if d <= limit:
        return round(max(25.0, base), 2)
    extra = round((d - limit) * per_km, 4)
    return float(round(max(25.0, base)) + math.ceil(extra))


async def _credit_rider_ledger(doc: dict, now: datetime) -> float | None:
    """Silently credits ₹2 bonus reserve + rider net payout on completed deliveries."""
    pid = doc.get("partner_id")
    if not pid:
        return None
    gross = float(doc.get("gross_delivery_fee") or max(25.0, doc.get("delivery_fee", 25.0)))
    reserve = 2.0
    net = float(doc.get("rider_net_payout") if doc.get("rider_net_payout") is not None else max(23.0, gross - reserve))
    dist = float(doc.get("delivery_distance_km") or 1.5)
    today_key = now.strftime("%Y-%m-%d")
    day_abbr = now.strftime("%a")

    existing = await db.rider_ledgers.find_one({"partner_id": pid}) or {}
    lifetime_orders = int(existing.get("lifetime_completed_orders", 0)) + 1
    lifetime_gross = round(float(existing.get("lifetime_gross_fees", 0.0)) + gross, 2)
    lifetime_net = round(float(existing.get("lifetime_net_paid", 0.0)) + net, 2)
    pool_bal = round(float(existing.get("bonus_pool_balance", 0.0)) + reserve, 2)
    bonus_awarded_total = float(existing.get("loyalty_bonuses_awarded", 0.0))

    daily_map = dict(existing.get("daily_stats") or {})
    day_row = dict(daily_map.get(today_key) or {"orders": 0, "net": 0.0, "km": 0.0})
    day_row["orders"] = int(day_row.get("orders", 0)) + 1
    day_row["net"] = round(float(day_row.get("net", 0.0)) + net, 2)
    day_row["km"] = round(float(day_row.get("km", 0.0)) + dist, 2)

    weekly_map = dict(existing.get("weekly_earnings") or {})
    weekly_map[day_abbr] = round(float(weekly_map.get(day_abbr, 0.0)) + net, 2)

    milestone_unlocked: float | None = None
    if lifetime_orders > 0 and lifetime_orders % 100 == 0:
        milestone_unlocked = round(pool_bal, 2)
        bonus_awarded_total = round(bonus_awarded_total + milestone_unlocked, 2)
        lifetime_net = round(lifetime_net + milestone_unlocked, 2)
        day_row["net"] = round(float(day_row["net"]) + milestone_unlocked, 2)
        weekly_map[day_abbr] = round(float(weekly_map[day_abbr]) + milestone_unlocked, 2)
        pool_bal = 0.0

    daily_map[today_key] = day_row
    await db.rider_ledgers.update_one(
        {"partner_id": pid},
        {
            "$set": {
                "partner_id": pid,
                "partner_name": doc.get("partner_name") or existing.get("partner_name") or "Delivery Partner",
                "partner_phone": doc.get("partner_phone") or existing.get("partner_phone") or "",
                "lifetime_completed_orders": lifetime_orders,
                "lifetime_gross_fees": lifetime_gross,
                "lifetime_net_paid": lifetime_net,
                "bonus_pool_balance": pool_bal,
                "loyalty_bonuses_awarded": bonus_awarded_total,
                "daily_stats": daily_map,
                "weekly_earnings": weekly_map,
                "updated_at": now,
            }
        },
        upsert=True,
    )
    return milestone_unlocked


async def _next_number() -> int:
    doc = await db.counters.find_one_and_update(
        {"_id": "order_seq"}, {"$inc": {"seq": 1}}, upsert=True, return_document=ReturnDocument.AFTER
    )
    return int(doc["seq"])


async def _get_order_or_404(order_id: str) -> dict:
    doc = await db.orders.find_one({"id": order_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    return doc


@router.get("/loyalty/me", response_model=LoyaltySummary)
async def my_loyalty(member: dict = Depends(current_member)):
    """Order count cycle (1..6) and unlocked Nikhil's Cloud Kitchen vouchers."""
    uid = member["user_id"]
    order_count = await db.orders.count_documents(
        {"user_id": uid, "status": {"$nin": ["rejected", "cancelled"]}}
    )
    voucher_docs = await db.vouchers.find({"user_id": uid}, {"_id": 0}).sort("created_at", -1).to_list(50)
    vouchers = [
        VoucherOut(**{**v, "created_at": _aware(v["created_at"])})
        for v in voucher_docs
    ]
    return LoyaltySummary(
        completed_orders=order_count,
        cycle_progress=order_count % 6,
        next_is_sixth=(order_count + 1) % 6 == 0,
        vouchers=vouchers,
    )


@router.get("/orders/stats", response_model=OrderStats)
async def order_stats(admin: dict = Depends(require_role("admin"))):
    start = datetime.combine(datetime.now(timezone.utc).date(), time.min, tzinfo=timezone.utc)
    pipeline = [
        {"$group": {
            "_id": None,
            "orders_today": {"$sum": {"$cond": [{"$gte": ["$created_at", start]}, 1, 0]}},
            "revenue_today": {"$sum": {"$cond": [
                {"$and": [
                    {"$gte": ["$created_at", start]},
                    {"$in": ["$status", ["placed", "accepted", "preparing", "ready", "out_for_delivery", "reached_location", "delivered"]]},
                ]},
                "$total", 0,
            ]}},
            "pending_count": {"$sum": {"$cond": [{"$eq": ["$status", "placed"]}, 1, 0]}},
            "active_deliveries": {"$sum": {"$cond": [{"$in": ["$status", ["out_for_delivery", "reached_location"]]}, 1, 0]}},
        }}
    ]
    rows = await db.orders.aggregate(pipeline).to_list(1)
    if not rows:
        return OrderStats()
    row = rows[0]
    return OrderStats(
        orders_today=row["orders_today"],
        revenue_today=float(row["revenue_today"]),
        pending_count=row["pending_count"],
        active_deliveries=row["active_deliveries"],
    )


@router.post("/orders", response_model=Order, status_code=201)
async def create_order(body: OrderCreate, member: dict = Depends(current_member)):
    """Place an online UPI order. Prices, fees, loyalty discounts & vouchers are computed server-side."""
    settings = await get_settings()
    if not settings.kitchen_open:
        raise HTTPException(status_code=400, detail="The kitchen is currently closed for new orders")

    menu_docs = await db.menu_items.find({"id": {"$in": [line.item_id for line in body.items]}}).to_list(100)
    by_id = {m["id"]: m for m in menu_docs}
    items: list[OrderItem] = []
    for line in body.items:
        m = by_id.get(line.item_id)
        if m is None:
            raise HTTPException(status_code=400, detail="One of the dishes is no longer on the menu")
        if not m.get("is_available", True):
            raise HTTPException(status_code=400, detail=f"Sold out right now: {m['name']}")
        variants = m.get("variants") or []
        matched_variant = next(
            (v for v in variants if v.get("label") == line.variant),
            None,
        )
        base_price = float(matched_variant["price"]) if matched_variant else float(m["price"])
        selected_variant = matched_variant["label"] if matched_variant else None
        portion = line.portion if line.portion in PORTION_SURCHARGES else None
        portion_extra = PORTION_SURCHARGES.get(portion or "", 0.0)
        valid_addons = [a for a in line.addons if a in ADDON_PRICES]
        addons_extra = sum(ADDON_PRICES[a] for a in valid_addons)
        unit_price = round(base_price + portion_extra + addons_extra, 2)
        items.append(OrderItem(
            item_id=m["id"],
            name=m["name"],
            price=unit_price,
            qty=line.qty,
            is_veg=bool(m.get("is_veg", True)),
            spice_level=line.spice_level,
            variant=selected_variant,
            portion=portion,
            addons=valid_addons,
        ))

    subtotal = round(sum(i.price * i.qty for i in items), 2)
    if body.customer_lat is not None and body.customer_lng is not None:
        distance_km = _haversine_km(
            float(getattr(settings, "origin_lat", 14.7502)),
            float(getattr(settings, "origin_lng", 78.5481)),
            body.customer_lat,
            body.customer_lng,
        )
    elif body.delivery_distance_km is not None:
        distance_km = round(float(body.delivery_distance_km), 2)
    else:
        distance_km = 1.5

    gross_trip_fee = _calculate_distance_fee(distance_km, settings)
    delivery_fee = (
        gross_trip_fee
        if settings.free_delivery_above <= 0 or subtotal < settings.free_delivery_above
        else 0.0
    )

    uid = member["user_id"]
    prior_orders = await db.orders.count_documents(
        {"user_id": uid, "status": {"$nin": ["rejected", "cancelled"]}}
    )
    order_seq = prior_orders + 1

    discount = 0.0
    applied_coupon: str | None = None
    reward_msg: str | None = None
    requested_code = (body.coupon_code or "").strip().upper()

    # Rule 1: Every 6th order above ₹1,000 automatically unlocks 10% Discount + Free Delivery
    if order_seq % 6 == 0 and subtotal > 1000:
        discount = round(subtotal * 0.10, 2)
        delivery_fee = 0.0
        applied_coupon = "LOYAL6TH"
        reward_msg = "6th Order Reward unlocked: 10% Discount + Free Delivery!"
    elif requested_code == "NIKHIL100":
        if subtotal < 499:
            raise HTTPException(status_code=400, detail="NIKHIL100 voucher requires subtotal of ₹499 or more")
        voucher = await db.vouchers.find_one({"user_id": uid, "code": "NIKHIL100", "used": False})
        if voucher is None:
            raise HTTPException(status_code=400, detail="Unlock NIKHIL100 first by placing an order above ₹1,000")
        discount = 100.0
        applied_coupon = "NIKHIL100"
        await db.vouchers.update_one({"id": voucher["id"]}, {"$set": {"used": True}})
    elif requested_code == "QUALITY10":
        if subtotal < 499:
            raise HTTPException(status_code=400, detail="QUALITY10 requires subtotal of ₹499 or more")
        discount = min(120.0, round(subtotal * 0.10, 2))
        applied_coupon = "QUALITY10"
    elif requested_code == "FREEDEL":
        if subtotal < 699:
            raise HTTPException(status_code=400, detail="FREEDEL requires subtotal of ₹699 or more")
        delivery_fee = 0.0
        applied_coupon = "FREEDEL"

    now = datetime.now(timezone.utc)

    # Rule 2: Order above ₹1,000 automatically unlocks a Nikhil's Cloud Kitchen Voucher
    if subtotal > 1000:
        voucher_doc = {
            "id": str(uuid.uuid4()),
            "user_id": uid,
            "code": "NIKHIL100",
            "title": "Nikhil's Cloud Kitchen ₹100 Voucher",
            "description": "Flat ₹100 OFF your next order above ₹499",
            "discount_amount": 100.0,
            "min_order": 499.0,
            "used": False,
            "created_at": now,
        }
        await db.vouchers.insert_one(voucher_doc)
        if not reward_msg:
            reward_msg = "Nikhil's Cloud Kitchen ₹100 Voucher (NIKHIL100) unlocked for your next order!"

    platform_fee = round(float(getattr(settings, "platform_fee", 10.0)), 2)
    wa_digits = "".join(ch for ch in (body.whatsapp_number or body.customer_phone) if ch.isdigit())
    if len(wa_digits) == 10:
        wa_digits = f"91{wa_digits}"

    rider_net_payout = round(max(23.0, gross_trip_fee - 2.0), 2)
    total = round(max(0.0, subtotal - discount) + delivery_fee + platform_fee, 2)
    order = Order(
        number=await _next_number(),
        user_id=uid,
        customer_name=body.customer_name.strip(),
        customer_phone=body.customer_phone.strip(),
        whatsapp_number=wa_digits or body.customer_phone.strip(),
        whatsapp_bill_opt_in=bool(body.whatsapp_bill_opt_in),
        address=body.address.strip(),
        note=body.note.strip(),
        items=items,
        subtotal=subtotal,
        discount=discount,
        delivery_fee=delivery_fee,
        delivery_distance_km=distance_km,
        rider_net_payout=rider_net_payout,
        platform_fee=platform_fee,
        total=total,
        coupon_code=applied_coupon,
        loyalty_reward_unlocked=reward_msg,
        order_sequence_for_user=order_seq,
        payment_method="upi",
        payment_app=body.payment_app,
        utr=body.utr.strip(),
        payment_status="pending",
        created_at=now,
        updated_at=now,
    )
    order_doc = {
        **order.model_dump(),
        "gross_delivery_fee": gross_trip_fee,
        "bonus_reserve": 2.0,
    }
    await db.orders.insert_one(order_doc)
    event_bus.publish("order_updated", {"order_id": order.id, "status": order.status})
    return order


@router.get("/delivery/payout-summary", response_model=RiderPayoutSummary)
async def delivery_payout_summary(member: dict = Depends(require_role("partner", "admin"))):
    """Clean rider payout meter & weekly earnings — zero internal reserve/holdback fields."""
    pid = member["user_id"]
    ledger = await db.rider_ledgers.find_one({"partner_id": pid}) or {}
    today_key = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    today_row = (ledger.get("daily_stats") or {}).get(today_key) or {}
    today_orders = int(today_row.get("orders", 0))
    today_net = round(float(today_row.get("net", 0.0)), 2)
    today_km = round(float(today_row.get("km", 0.0)), 2)
    avg_payout = round(today_net / today_orders, 2) if today_orders > 0 else 0.0
    weekly_map = ledger.get("weekly_earnings") or {}
    days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    weekly_bars = [{"day": d, "amount": round(float(weekly_map.get(d, 0.0)), 2)} for d in days]
    return RiderPayoutSummary(
        today_completed_orders=today_orders,
        today_net_earnings=today_net,
        avg_payout_per_order=avg_payout,
        today_distance_km=today_km,
        daily_target=600.0,
        lifetime_completed_orders=int(ledger.get("lifetime_completed_orders", 0)),
        loyalty_bonus_earned=round(float(ledger.get("loyalty_bonuses_awarded", 0.0)), 2),
        weekly_bars=weekly_bars,
    )


@router.get("/admin/rider-bonus-pool", response_model=List[AdminRiderBonusEntry])
async def admin_rider_bonus_pool(admin: dict = Depends(require_role("admin"))):
    """Admin-only view of gross delivery fees collected, net rider pay, and silent ₹2 reserve pool."""
    docs = await db.rider_ledgers.find({}, {"_id": 0}).sort("lifetime_completed_orders", -1).to_list(200)
    out: list[AdminRiderBonusEntry] = []
    for d in docs:
        lifetime = int(d.get("lifetime_completed_orders", 0))
        out.append(
            AdminRiderBonusEntry(
                partner_id=d.get("partner_id", ""),
                partner_name=d.get("partner_name", "Delivery Partner"),
                partner_phone=d.get("partner_phone", ""),
                lifetime_completed_orders=lifetime,
                milestone_cycle_progress=lifetime % 100,
                gross_delivery_fees=round(float(d.get("lifetime_gross_fees", 0.0)), 2),
                net_paid_to_rider=round(float(d.get("lifetime_net_paid", 0.0)), 2),
                silent_reserve_balance=round(float(d.get("bonus_pool_balance", 0.0)), 2),
                loyalty_bonuses_awarded=round(float(d.get("loyalty_bonuses_awarded", 0.0)), 2),
            )
        )
    return out


@router.get("/delivery/orders", response_model=List[Order])
async def delivery_queue(member: dict = Depends(require_role("partner", "admin"))):
    """The signed-in delivery partner's assigned runs."""
    docs = await db.orders.find({"partner_id": member["user_id"]}).sort("created_at", -1).to_list(200)
    return [_as_order(d) for d in docs]


@router.get("/orders", response_model=List[Order])
async def list_orders(member: dict = Depends(current_member)):
    # Staff see everything; customers only their own — scoped in the query, never after the fetch.
    q = {} if member["role"] == "admin" else {"user_id": member["user_id"]}
    docs = await db.orders.find(q).sort("created_at", -1).to_list(300)
    return [_as_order(d) for d in docs]


@router.get("/orders/{order_id}", response_model=Order)
async def get_order(order_id: str, member: dict = Depends(current_member)):
    doc = await _get_order_or_404(order_id)
    visible = (
        member["role"] == "admin"
        or doc["user_id"] == member["user_id"]
        or doc.get("partner_id") == member["user_id"]
    )
    if not visible:
        raise HTTPException(status_code=404, detail="Order not found")
    return _as_order(doc)


@router.patch("/orders/{order_id}/status", response_model=Order)
async def update_status(order_id: str, body: OrderStatusIn, member: dict = Depends(current_member)):
    doc = await _get_order_or_404(order_id)
    is_admin = member["role"] == "admin"
    is_owner = doc["user_id"] == member["user_id"]
    is_assigned_partner = member["role"] == "partner" and doc.get("partner_id") == member["user_id"]
    if not (is_admin or is_owner or is_assigned_partner):
        raise HTTPException(status_code=404, detail="Order not found")

    if is_admin:
        allowed = ADMIN_FLOW.get(doc["status"], set())
    elif is_assigned_partner:
        allowed = PARTNER_FLOW.get(doc["status"], set())
    else:
        allowed = CUSTOMER_FLOW.get(doc["status"], set())
    if body.status not in allowed:
        raise HTTPException(
            status_code=403,
            detail=f"Cannot move an order from '{doc['status']}' to '{body.status}'",
        )

    now = datetime.now(timezone.utc)
    updates: dict = {"status": body.status, "updated_at": now}
    if body.status == "delivered" and doc.get("payment_method") in ONLINE_UPI:
        updates["payment_status"] = "paid"
    milestone_awarded: float | None = None
    if body.status == "delivered" and doc.get("status") != "delivered":
        milestone_awarded = await _credit_rider_ledger(doc, now)
        if milestone_awarded is not None:
            updates["milestone_bonus_unlocked"] = milestone_awarded
    doc = await db.orders.find_one_and_update(
        {"id": order_id}, {"$set": updates}, return_document=ReturnDocument.AFTER
    )
    updated = _as_order(doc)
    event_bus.publish("order_updated", {"order_id": updated.id, "status": updated.status})
    return updated


@router.patch("/orders/{order_id}/payment", response_model=Order)
async def update_payment_status(order_id: str, body: OrderPaymentIn, admin: dict = Depends(require_role("admin"))):
    """Admin marks an online UPI/UTR payment verified as paid."""
    await _get_order_or_404(order_id)
    doc = await db.orders.find_one_and_update(
        {"id": order_id},
        {"$set": {"payment_status": body.payment_status, "updated_at": datetime.now(timezone.utc)}},
        return_document=ReturnDocument.AFTER,
    )
    updated = _as_order(doc)
    event_bus.publish("order_updated", {"order_id": updated.id, "status": updated.status})
    return updated


@router.patch("/orders/{order_id}/assign", response_model=Order)
async def assign_partner(order_id: str, body: OrderAssignIn, admin: dict = Depends(require_role("admin"))):
    doc = await _get_order_or_404(order_id)
    if doc["status"] in ("delivered", "cancelled", "rejected"):
        raise HTTPException(status_code=400, detail="This order is already closed")
    partner = await db.users.find_one({"user_id": body.partner_id, **IN_ENV}, {"_id": 0})
    if partner is None or effective_role(partner.get("role")) != "partner":
        raise HTTPException(status_code=400, detail="That person is not a delivery partner")
    rider_name = partner.get("name") or (partner.get("email") or "Rider").split("@")[0]
    rider_phone = partner.get("phone") or None
    doc = await db.orders.find_one_and_update(
        {"id": order_id},
        {"$set": {
            "partner_id": body.partner_id,
            "partner_name": rider_name,
            "partner_phone": rider_phone,
            "updated_at": datetime.now(timezone.utc),
        }},
        return_document=ReturnDocument.AFTER,
    )
    updated = _as_order(doc)
    event_bus.publish("order_updated", {"order_id": updated.id, "status": updated.status})
    return updated


@router.patch("/orders/{order_id}/tracking", response_model=Order)
async def update_live_tracking(order_id: str, body: OrderTrackingIn, member: dict = Depends(require_role("admin", "partner"))):
    """Update delivery partner name, phone, and WhatsApp live location URL for customer tracking."""
    doc = await _get_order_or_404(order_id)
    if member["role"] == "partner" and doc.get("partner_id") != member["user_id"]:
        raise HTTPException(status_code=404, detail="Order not found")
    updates: dict = {"updated_at": datetime.now(timezone.utc)}
    if body.partner_name is not None:
        updates["partner_name"] = body.partner_name.strip()
    if body.partner_phone is not None:
        updates["partner_phone"] = body.partner_phone.strip()
    if body.live_location_url is not None:
        updates["live_location_url"] = body.live_location_url.strip()
    doc = await db.orders.find_one_and_update(
        {"id": order_id},
        {"$set": updates},
        return_document=ReturnDocument.AFTER,
    )
    updated = _as_order(doc)
    event_bus.publish("order_updated", {"order_id": updated.id, "status": updated.status})
    return updated


@router.patch("/orders/{order_id}/issue", response_model=Order)
async def report_delivery_issue(order_id: str, body: OrderIssueIn, member: dict = Depends(require_role("admin", "partner"))):
    """Publish a quick rider issue update (Delay at Kitchen, Traffic Delay, etc.) to customer tracking."""
    doc = await _get_order_or_404(order_id)
    if member["role"] == "partner" and doc.get("partner_id") != member["user_id"]:
        raise HTTPException(status_code=404, detail="Order not found")
    updated_doc = await db.orders.find_one_and_update(
        {"id": order_id},
        {"$set": {"rider_issue_note": body.issue.strip(), "updated_at": datetime.now(timezone.utc)}},
        return_document=ReturnDocument.AFTER,
    )
    updated = _as_order(updated_doc)
    event_bus.publish(
        "order_updated",
        {"order_id": updated.id, "status": updated.status, "issue": updated.rider_issue_note},
    )
    return updated


@router.post("/delivery/register")
async def register_partner(body: PartnerRegisterIn, member: dict = Depends(current_member)):
    """Store redacted partner onboarding record (raw Aadhaar digits are never stored or returned)."""
    now = datetime.now(timezone.utc)
    record = {
        "user_id": member["user_id"],
        "full_name": body.full_name.strip(),
        "phone": body.phone.strip(),
        "aadhaar_status": "[Aadhaar Redacted]",
        "vehicle_type": body.vehicle_type,
        "vehicle_reg": body.vehicle_reg.strip().upper(),
        "emergency_contact": body.emergency_contact.strip(),
        "verified": True,
        "updated_at": now,
    }
    await db.partner_profiles.update_one(
        {"user_id": member["user_id"]}, {"$set": record}, upsert=True
    )
    return {
        "verified": True,
        "user_id": member["user_id"],
        "full_name": record["full_name"],
        "aadhaar_display": "[Aadhaar Redacted]",
        "vehicle_type": record["vehicle_type"],
        "vehicle_reg": record["vehicle_reg"],
    }
