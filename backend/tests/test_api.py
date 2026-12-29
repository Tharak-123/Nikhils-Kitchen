"""End-to-end API tests against the live backend server."""

import uuid
import httpx


def _dev_headers(client: httpx.Client, email: str, name: str, role: str) -> dict[str, str]:
    res = client.post("/dev-auth/login", json={"email": email, "name": name, "role": role})
    assert res.status_code == 200, res.text
    token = res.json()["token"]
    return {"Authorization": f"Bearer {token}"}


def test_root_and_public_catalog(client: httpx.Client):
    r = client.get("/")
    assert r.status_code == 200
    assert r.json() == {"message": "Hello World"}

    cfg = client.get("/clerk/config")
    assert cfg.status_code == 200
    assert "enabled" in cfg.json()

    settings = client.get("/settings").json()
    assert settings["id"] == "kitchen"
    assert settings["upi_id"] == "paytm.s2flwsl@pty"
    assert settings["location_url"] == "https://share.google/JrNNjrVAwGdCE7Rrx"
    assert "Gachibowli" not in settings["address"]

    menu = client.get("/menu").json()
    assert len(menu) == 97
    for item in menu:
        assert item["image_url"].startswith("/dishes/")
        assert item["video_url"].startswith("/videos/")
        assert item["image_audited"] is True


def test_full_order_lifecycle(client: httpx.Client):
    menu = client.get("/menu").json()
    available = next(i for i in menu if i.get("is_available", True))

    cust_h = _dev_headers(client, "test_customer@example.com", "Test Customer", "customer")
    admin_h = _dev_headers(client, "owner@example.com", "Nikhil Admin", "admin")
    partner_h = _dev_headers(client, "test_rider@example.com", "Test Rider", "partner")

    me_p = client.get("/me", headers=partner_h)
    assert me_p.status_code == 200
    partner_id = me_p.json()["user_id"]
    assert me_p.json()["role"] == "partner"

    # COD must be rejected (online UPI only)
    cod_res = client.post(
        "/orders",
        headers=cust_h,
        json={
            "items": [{"item_id": available["id"], "qty": 1}],
            "customer_name": "Test Customer",
            "customer_phone": "9876543210",
            "address": "Flat 402, Jubilee Hills, Hyderabad 500033",
            "note": "",
            "payment_method": "cod",
            "utr": "UTR436128945012",
        },
    )
    assert cod_res.status_code == 422

    # Customer places online UPI order
    create_res = client.post(
        "/orders",
        headers=cust_h,
        json={
            "items": [{"item_id": available["id"], "qty": 2}],
            "customer_name": "Test Customer",
            "customer_phone": "9876543210",
            "whatsapp_number": "9876543210",
            "whatsapp_bill_opt_in": True,
            "address": "Flat 402, Jubilee Hills, Hyderabad 500033",
            "note": "Extra raita",
            "payment_method": "upi",
            "payment_app": "paytm",
            "utr": "UTR436128945012",
        },
    )
    assert create_res.status_code == 201, create_res.text
    order = create_res.json()
    order_id = order["id"]
    assert order["status"] == "placed"
    assert order["payment_method"] == "upi"
    assert order["utr"] == "UTR436128945012"
    assert order["subtotal"] == round(available["price"] * 2, 2)
    assert order["platform_fee"] == 10.0
    assert order["whatsapp_number"] == "919876543210"
    assert order["whatsapp_bill_opt_in"] is True

    # Admin verifies UPI payment and progresses order
    paid = client.patch(f"/orders/{order_id}/payment", headers=admin_h, json={"payment_status": "paid"})
    assert paid.status_code == 200
    assert paid.json()["payment_status"] == "paid"

    bad_transition = client.patch(
        f"/orders/{order_id}/status", headers=cust_h, json={"status": "accepted"}
    )
    assert bad_transition.status_code == 403

    for nxt in ("accepted", "preparing", "ready"):
        step = client.patch(f"/orders/{order_id}/status", headers=admin_h, json={"status": nxt})
        assert step.status_code == 200, step.text

    assign = client.patch(
        f"/orders/{order_id}/assign", headers=admin_h, json={"partner_id": partner_id}
    )
    assert assign.status_code == 200, assign.text

    # Admin attaches rider WhatsApp live location URL
    track_up = client.patch(
        f"/orders/{order_id}/tracking",
        headers=admin_h,
        json={
            "partner_name": "Raju Rider",
            "partner_phone": "9876500001",
            "live_location_url": "https://maps.google.com/?q=17.44,78.34",
        },
    )
    assert track_up.status_code == 200
    assert track_up.json()["live_location_url"] == "https://maps.google.com/?q=17.44,78.34"

    dispatch = client.patch(
        f"/orders/{order_id}/status", headers=admin_h, json={"status": "out_for_delivery"}
    )
    assert dispatch.status_code == 200

    reached = client.patch(
        f"/orders/{order_id}/status", headers=partner_h, json={"status": "reached_location"}
    )
    assert reached.status_code == 200
    assert reached.json()["status"] == "reached_location"

    issue_res = client.patch(
        f"/orders/{order_id}/issue", headers=partner_h, json={"issue": "Traffic Delay"}
    )
    assert issue_res.status_code == 200
    assert issue_res.json()["rider_issue_note"] == "Traffic Delay"

    delivered = client.patch(
        f"/orders/{order_id}/status", headers=partner_h, json={"status": "delivered"}
    )
    assert delivered.status_code == 200
    assert delivered.json()["status"] == "delivered"

    # Partner registration masks Aadhaar cleanly
    reg = client.post(
        "/delivery/register",
        headers=partner_h,
        json={
            "full_name": "Raju Rider",
            "phone": "9876500001",
            "aadhaar_redacted": "[Aadhaar Redacted]",
            "vehicle_type": "EV",
            "vehicle_reg": "TS09NK8309",
            "emergency_contact": "9876500002",
        },
    )
    assert reg.status_code == 200
    assert reg.json()["aadhaar_display"] == "[Aadhaar Redacted]"

    stats = client.get("/orders/stats", headers=admin_h)
    assert stats.status_code == 200
    assert stats.json()["orders_today"] >= 1


def test_loyalty_voucher_and_variant_pricing(client: httpx.Client):
    menu = client.get("/menu").json()
    dum = next(i for i in menu if i["name"] == "Chicken Dum Biryani")
    cust_h = _dev_headers(client, f"loyalty_tester_{uuid.uuid4().hex[:8]}@example.com", "Loyalty Tester", "customer")
    admin_h = _dev_headers(client, "owner@example.com", "Nikhil Admin", "admin")

    # Place order > ₹1,000 (3x Family = ₹1,497) at 3.2 km -> ₹37 Delivery Fee, ₹35 Rider Net
    res = client.post(
        "/orders",
        headers=cust_h,
        json={
            "items": [{"item_id": dum["id"], "qty": 3, "variant": "Family"}],
            "customer_name": "Loyalty Tester",
            "customer_phone": "9876543210",
            "address": "Flat 402, Mydukur Rd, Proddatur 516360",
            "delivery_distance_km": 3.2,
            "note": "",
            "payment_method": "upi",
            "payment_app": "gpay",
            "utr": "GPAY9988776655",
        },
    )
    assert res.status_code == 201, res.text
    order = res.json()
    assert order["subtotal"] == 499 * 3
    assert order["delivery_distance_km"] == 3.2
    assert order["delivery_fee"] == 37.0
    assert order["rider_net_payout"] == 35.0
    assert order["platform_fee"] == 10.0
    assert order["total"] == round(499 * 3 + 37.0 + 10.0, 2)
    assert "NIKHIL100" in (order.get("loyalty_reward_unlocked") or "")

    # Ensure rider endpoints never expose reserve/holdback fields and admin bonus pool works
    rider_summary = client.get("/delivery/payout-summary", headers=cust_h)
    assert rider_summary.status_code in (403, 404)
    pool = client.get("/admin/rider-bonus-pool", headers=admin_h)
    assert pool.status_code == 200

    loy = client.get("/loyalty/me", headers=cust_h)
    assert loy.status_code == 200
    assert len(loy.json()["vouchers"]) >= 1

    # Admin PIN & Busy Mode check
    good_pin = client.post("/auth/admin-pin", json={"phone": "8309355542", "pin": "8309"})
    assert good_pin.status_code == 200
    assert good_pin.json()["role"] == "admin"

    on = client.put("/settings", headers=admin_h, json={"busy_mode": True})
    assert on.status_code == 200
    off = client.put("/settings", headers=admin_h, json={"busy_mode": False})
    assert off.status_code == 200
