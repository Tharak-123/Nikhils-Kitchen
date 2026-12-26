from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument

from lib.authz import require_role
from lib.db import db
from lib.events import event_bus
from models.menu import MenuItem, MenuItemCreate, MenuItemUpdate

router = APIRouter()


@router.get("/menu", response_model=List[MenuItem])
async def list_menu():
    """Public catalog. Sold-out items are returned too — the UI greys them out."""
    docs = await db.menu_items.find().sort([("category", 1), ("name", 1)]).to_list(500)
    return [MenuItem(**d) for d in docs]


@router.post("/menu", response_model=MenuItem, status_code=201)
async def create_item(body: MenuItemCreate, admin: dict = Depends(require_role("admin"))):
    item = MenuItem(**body.model_dump())
    await db.menu_items.insert_one(item.model_dump())
    event_bus.publish("menu_updated", {"item_id": item.id})
    return item


@router.put("/menu/{item_id}", response_model=MenuItem)
async def update_item(item_id: str, body: MenuItemUpdate, admin: dict = Depends(require_role("admin"))):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="Nothing to update")
    doc = await db.menu_items.find_one_and_update(
        {"id": item_id}, {"$set": updates}, projection={"_id": 0}, return_document=ReturnDocument.AFTER
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Menu item not found")
    event_bus.publish("menu_updated", {"item_id": item_id})
    return MenuItem(**doc)


@router.delete("/menu/{item_id}", status_code=204)
async def delete_item(item_id: str, admin: dict = Depends(require_role("admin"))):
    res = await db.menu_items.delete_one({"id": item_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Menu item not found")
    event_bus.publish("menu_updated", {"item_id": item_id})
