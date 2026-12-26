"""End-to-end API tests against the live backend server."""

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

    settings = client.get("/settings")
    assert settings.status_code == 200
    assert settings.json()["id"] == "kitchen"

    menu = client.get("/menu")
    assert menu.status_code == 200
    items = menu.json()
    assert len(items) >= 1
    assert all("id" in i and "price" in i for i in items)


def test_full_order_lifecycle(client: httpx.Client):
    menu = client.get("/menu").json()
    available = next(i for i in menu if i.get("is_available", True))

    cust_h = _dev_headers(client, "test_customer@example.com", "Test Customer", "customer")
    admin_h = _dev_headers(client, "owner@example.com", "Nikhil Admin", "admin")
    partner_h = _dev_headers(client, "test_rider@example.com", "Test Rider", "partner")

    # Ensure partner profile exists in DB
    me_p = client.get("/me", headers=partner_h)
    assert me_p.status_code == 200
    partner_id = me_p.json()["user_id"]
    assert me_p.json()["role"] == "partner"

    # Customer places an order
    create_res = client.post(
        "/orders",
        headers=cust_h,
        json={
            "items": [{"item_id": available["id"], "qty": 2}],
            "customer_name": "Test Customer",
            "customer_phone": "9876543210",
            "address": "Flat 402, Jubilee Hills, Hyderabad 500033",
            "note": "Extra raita",
            "payment_method": "cod",
        },
    )
    assert create_res.status_code == 201, create_res.text
    order = create_res.json()
    order_id = order["id"]
    assert order["status"] == "placed"
    assert order["subtotal"] == round(available["price"] * 2, 2)

    # Customer cannot accept their own order
    bad_transition = client.patch(
        f"/orders/{order_id}/status", headers=cust_h, json={"status": "accepted"}
    )
    assert bad_transition.status_code == 403

    # Admin progresses order through kitchen pipeline and assigns partner
    for nxt in ("accepted", "preparing", "ready"):
        step = client.patch(f"/orders/{order_id}/status", headers=admin_h, json={"status": nxt})
        assert step.status_code == 200, step.text
        assert step.json()["status"] == nxt

    assign = client.patch(
        f"/orders/{order_id}/assign", headers=admin_h, json={"partner_id": partner_id}
    )
    assert assign.status_code == 200, assign.text
    assert assign.json()["partner_id"] == partner_id

    dispatch = client.patch(
        f"/orders/{order_id}/status", headers=admin_h, json={"status": "out_for_delivery"}
    )
    assert dispatch.status_code == 200

    # Partner sees the order in delivery queue and marks delivered
    queue = client.get("/delivery/orders", headers=partner_h)
    assert queue.status_code == 200
    assert any(o["id"] == order_id for o in queue.json())

    delivered = client.patch(
        f"/orders/{order_id}/status", headers=partner_h, json={"status": "delivered"}
    )
    assert delivered.status_code == 200
    assert delivered.json()["status"] == "delivered"
    assert delivered.json()["payment_status"] == "paid"

    # Admin stats endpoint works
    stats = client.get("/orders/stats", headers=admin_h)
    assert stats.status_code == 200
    assert stats.json()["orders_today"] >= 1


def test_customization_pricing_and_busy_mode(client: httpx.Client):
    menu = client.get("/menu").json()
    available = next(i for i in menu if i.get("is_available", True))
    cust_h = _dev_headers(client, "test_customer@example.com", "Test Customer", "customer")
    admin_h = _dev_headers(client, "owner@example.com", "Nikhil Admin", "admin")

    # Customized item (Jumbo +80, Burani Raita +30) computed server-side
    res = client.post(
        "/orders",
        headers=cust_h,
        json={
            "items": [
                {
                    "item_id": available["id"],
                    "qty": 1,
                    "spice_level": 3,
                    "portion": "Jumbo",
                    "addons": ["Burani Raita"],
                }
            ],
            "customer_name": "Test Customer",
            "customer_phone": "9876543210",
            "address": "Flat 402, Jubilee Hills, Hyderabad 500033",
            "note": "",
            "payment_method": "upi",
        },
    )
    assert res.status_code == 201, res.text
    order = res.json()
    assert order["subtotal"] == round(available["price"] + 80 + 30, 2)
    assert order["items"][0]["portion"] == "Jumbo"
    assert order["items"][0]["addons"] == ["Burani Raita"]

    # Toggle busy mode on and back off
    on = client.put("/settings", headers=admin_h, json={"busy_mode": True})
    assert on.status_code == 200
    assert on.json()["busy_mode"] is True

    off = client.put("/settings", headers=admin_h, json={"busy_mode": False})
    assert off.status_code == 200
    assert off.json()["busy_mode"] is False

    menu = client.get("/menu").json()
    assert len(menu) == 97
    categories = {i["category"] for i in menu}
    assert {
        "Veg Biryani",
        "Non-Veg Biryani",
        "Veg Starters",
        "Non-Veg Starters (Chicken)",
        "Non-Veg Starters (Mutton, Fish & Prawns)",
        "Tandoori — Veg",
        "Tandoori — Non-Veg",
        "Veg Rice & Noodles",
        "Non-Veg Rice & Noodles",
        "Veg Curries",
        "Non-Veg Curries",
        "Indian Breads",
        "Egg Items",
    }.issubset(categories)

    # Flat ₹45 delivery fee & 8309355542 admin phone in settings
    s = client.get("/settings").json()
    assert s["delivery_fee"] == 45
    assert s["admin_phone"] == "8309355542"
    assert s["support_phone"] == "7337331372"

    # Mobile OTP sign-in (local dev) and production-safe Admin PIN sign-in for 8309355542
    otp_req = client.post("/dev-auth/phone-otp/request", json={"phone": "8309355542"})
    assert otp_req.status_code == 200
    dev_otp = otp_req.json()["dev_otp"]
    otp_ver = client.post("/dev-auth/phone-otp/verify", json={"phone": "8309355542", "otp": dev_otp})
    assert otp_ver.status_code == 200
    assert otp_ver.json()["role"] == "admin"

    bad_pin = client.post("/auth/admin-pin", json={"phone": "8309355542", "pin": "0000"})
    assert bad_pin.status_code == 401

    good_pin = client.post("/auth/admin-pin", json={"phone": "8309355542", "pin": "8309"})
    assert good_pin.status_code == 200
    assert good_pin.json()["role"] == "admin"

    cust_login = client.post("/auth/customer-login", json={"name": "Priya", "phone": "9876543210"})
    assert cust_login.status_code == 200
    assert cust_login.json()["role"] == "customer"

    blocked_admin_as_cust = client.post("/auth/customer-login", json={"name": "Fake", "phone": "8309355542"})
    assert blocked_admin_as_cust.status_code == 403

    # Variant pricing check: Chicken Dum Biryani Family ₹499 + flat ₹45 delivery = ₹544
    dum = next(i for i in menu if i["name"] == "Chicken Dum Biryani")
    cust_h = _dev_headers(client, "test_customer@example.com", "Test Customer", "customer")
    v_order = client.post(
        "/orders",
        headers=cust_h,
        json={
            "items": [{"item_id": dum["id"], "qty": 1, "variant": "Family"}],
            "customer_name": "Test Customer",
            "customer_phone": "9876543210",
            "address": "Flat 402, Jubilee Hills, Hyderabad 500033",
            "note": "",
            "payment_method": "cod",
        },
    )
    assert v_order.status_code == 201, v_order.text
    assert v_order.json()["subtotal"] == 499
    assert v_order.json()["delivery_fee"] == 45
    assert v_order.json()["total"] == 544

    # SSE stream responds with event-stream content-type
    with client.stream("GET", "/events/stream") as stream_res:
        assert stream_res.status_code == 200
        assert "text/event-stream" in stream_res.headers.get("content-type", "")
        first_line = next(stream_res.iter_lines())
        assert first_line.startswith("event:")
