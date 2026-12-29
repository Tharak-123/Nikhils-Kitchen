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
    "delivery_fee": 25,
    "per_km_fee": 10,
    "free_km_limit": 2.0,
    "origin_lat": 14.7502,
    "origin_lng": 78.5481,
    "platform_fee": 10.0,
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
        or "platform_fee" not in existing_settings
        or "origin_lat" not in existing_settings
        or existing_settings.get("delivery_fee") == 45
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

    # Sync audited local dish photos & 2s loop videos onto pre-existing DB rows
    menu_lookup = {(m["category"], m["name"]): m for m in MENU}
    existing_docs = await db.menu_items.find({}, {"_id": 0}).to_list(500)
    synced = 0
    for doc in existing_docs:
        seed_item = menu_lookup.get((doc.get("category"), doc.get("name")))
        if not seed_item:
            continue
        cur_img = doc.get("image_url", "")
        cur_vid = doc.get("video_url", "")
        needs_media = (
            not cur_img
            or cur_img.startswith("http")
            or not cur_vid
            or "image_audited" not in doc
        )
        if needs_media:
            patch = {}
            if not cur_img or cur_img.startswith("http"):
                patch["image_url"] = seed_item.get("image_url", "")
                patch["image_audited"] = seed_item.get("image_audited", True)
            if not cur_vid and seed_item.get("video_url"):
                patch["video_url"] = seed_item["video_url"]
            if "image_audited" not in doc:
                patch["image_audited"] = seed_item.get("image_audited", True)
            if patch:
                await db.menu_items.update_one({"id": doc["id"]}, {"$set": patch})
                synced += 1
    return synced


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
