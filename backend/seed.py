"""Seed the kitchen: settings singleton, order counter and the complete 97-item menu.
Run: cd backend && python seed.py — idempotent, safe to re-run."""

import asyncio
import json
import uuid
from pathlib import Path

from lib.db import db, ensure_indexes

SETTINGS = {
    "id": "kitchen",
    "kitchen_name": "Nikhil's Cloud Kitchen",
    "tagline": "Quality Matters... · Nikhil's Signature Biryani @ ₹99",
    "kitchen_whatsapp": "918309355542",
    "admin_phone": "8309355542",
    "support_phone": "7337331372",
    "upi_id": "paytm.s2flwsl@pty",
    "upi_name": "Nikhil's Cloud Kitchen",
    "delivery_fee": 45,
    "free_delivery_above": 0,
    "kitchen_open": True,
    "busy_mode": False,
    "daily_revenue_target": 15000,
    "address": "Nikhil's Cloud Kitchen · Official Location",
    "location_url": "https://share.google/JrNNjrVAwGdCE7Rrx",
    "eta_minutes": 35,
}

MENU_PATH = Path(__file__).parent / "menu_data.json"
MENU: list[dict] = json.loads(MENU_PATH.read_text(encoding="utf-8"))


async def _sync_catalog(force_menu: bool = False) -> int:
    existing_settings = await db.settings.find_one({"id": "kitchen"}, {"_id": 0})
    needs_settings_upgrade = (
        existing_settings is None
        or existing_settings.get("kitchen_whatsapp") == "919000000000"
        or existing_settings.get("upi_id") == "nikhilscloudkitchen@upi"
        or "Gachibowli" in str(existing_settings.get("address", ""))
        or not existing_settings.get("location_url")
    )
    if needs_settings_upgrade:
        await db.settings.update_one({"id": "kitchen"}, {"$set": SETTINGS}, upsert=True)
    else:
        await db.settings.update_one({"id": "kitchen"}, {"$setOnInsert": SETTINGS}, upsert=True)

    # Order numbers start at 1001.
    await db.counters.update_one({"_id": "order_seq"}, {"$setOnInsert": {"seq": 1000}}, upsert=True)

    count = await db.menu_items.count_documents({})
    if force_menu or count == 0 or count < 50:
        if count > 0:
            existing_docs = await db.menu_items.find({}, {"_id": 0}).to_list(500)
            for doc in existing_docs:
                await db.menu_items.delete_one({"id": doc["id"]})
        for item in MENU:
            await db.menu_items.insert_one({"id": str(uuid.uuid4()), "is_available": True, **item})
        return len(MENU)
    return 0


async def ensure_seeded() -> int:
    await ensure_indexes()
    return await _sync_catalog(force_menu=False)


async def main() -> None:
    await ensure_indexes()
    await db.settings.update_one({"id": "kitchen"}, {"$set": SETTINGS}, upsert=True)
    seeded = await _sync_catalog(force_menu=True)
    print(f"seeded {seeded} menu items; settings (UPI paytm.s2flwsl@pty, ₹45 flat fee, location URL) + counter upserted")


if __name__ == "__main__":
    asyncio.run(main())
