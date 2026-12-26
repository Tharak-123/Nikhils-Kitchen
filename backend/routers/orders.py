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
    Order,
    OrderAssignIn,
    OrderCreate,
    OrderItem,
    OrderStats,
    OrderStatusIn,
)
from routers.settings import get_settings

router = APIRouter()

# Who may move an order into which next state — enforced server-side on every request.
ADMIN_FLOW = {
    "placed": {"accepted", "rejected", "cancelled"},
    "accepted": {"preparing", "cancelled"},
    "preparing": {"ready", "cancelled"},
    "ready": {"out_for_delivery"},
    "out_for_delivery": {"delivered"},
}
PARTNER_FLOW = {"out_for_delivery": {"delivered"}}
CUSTOMER_FLOW = {"placed": {"cancelled"}}
COLLECT_ON_DELIVERY = {"cod", "upi"}


def _aware(dt: datetime) -> datetime:
    """Motor hands naive datetimes back from BSON — normalise to aware UTC on read."""
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _as_order(doc: dict) -> Order:
    doc = {**doc, "created_at": _aware(doc["created_at"]), "updated_at": _aware(doc["updated_at"])}
    return Order(**doc)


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
                    {"$in": ["$status", ["placed", "accepted", "preparing", "ready", "out_for_delivery", "delivered"]]},
                ]},
                "$total", 0,
            ]}},
            "pending_count": {"$sum": {"$cond": [{"$eq": ["$status", "placed"]}, 1, 0]}},
            "active_deliveries": {"$sum": {"$cond": [{"$eq": ["$status", "out_for_delivery"]}, 1, 0]}},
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
    """Place an order. Prices, fees and totals are computed server-side from the live menu — never trusted from the body."""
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
    delivery_fee = (
        float(settings.delivery_fee)
        if settings.free_delivery_above <= 0 or subtotal < settings.free_delivery_above
        else 0.0
    )
    now = datetime.now(timezone.utc)
    order = Order(
        number=await _next_number(),
        user_id=member["user_id"],
        customer_name=body.customer_name.strip(),
        customer_phone=body.customer_phone.strip(),
        address=body.address.strip(),
        note=body.note.strip(),
        items=items,
        subtotal=subtotal,
        delivery_fee=delivery_fee,
        total=round(subtotal + delivery_fee, 2),
        payment_method=body.payment_method,
        created_at=now,
        updated_at=now,
    )
    await db.orders.insert_one(order.model_dump())
    event_bus.publish("order_updated", {"order_id": order.id, "status": order.status})
    return order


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
        # 404, not 403 — never leak another customer's order's existence.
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

    updates: dict = {"status": body.status, "updated_at": datetime.now(timezone.utc)}
    if body.status == "delivered" and doc.get("payment_method") in COLLECT_ON_DELIVERY:
        updates["payment_status"] = "paid"  # collected on the doorstep
    doc = await db.orders.find_one_and_update(
        {"id": order_id}, {"$set": updates}, return_document=ReturnDocument.AFTER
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
    doc = await db.orders.find_one_and_update(
        {"id": order_id},
        {"$set": {
            "partner_id": body.partner_id,
            "partner_name": rider_name,
            "updated_at": datetime.now(timezone.utc),
        }},
        return_document=ReturnDocument.AFTER,
    )
    updated = _as_order(doc)
    event_bus.publish("order_updated", {"order_id": updated.id, "status": updated.status})
    return updated
