from fastapi import APIRouter, Depends

from lib.authz import require_role
from lib.db import db
from lib.events import event_bus
from models.settings import KitchenSettings, SettingsUpdate

router = APIRouter()


async def get_settings() -> KitchenSettings:
    doc = await db.settings.find_one({"id": "kitchen"}, {"_id": 0})
    return KitchenSettings(**doc) if doc else KitchenSettings()


@router.get("/settings", response_model=KitchenSettings)
async def read_settings():
    return await get_settings()


@router.put("/settings", response_model=KitchenSettings)
async def update_settings(body: SettingsUpdate, admin: dict = Depends(require_role("admin"))):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if updates:
        await db.settings.update_one({"id": "kitchen"}, {"$set": updates}, upsert=True)
        event_bus.publish("settings_updated", updates)
    return await get_settings()
