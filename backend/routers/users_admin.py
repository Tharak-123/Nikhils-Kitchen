from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument
from pydantic import BaseModel

from lib.authz import IN_ENV, RANK, ROLES, current_member, effective_role, require_role
from lib.db import db

router = APIRouter()


@router.get("/me")
async def me(member: dict = Depends(current_member)):
    """Who am I in this app: user_id, role and contact fields (server-derived, never from the body)."""
    return member


class ContactIn(BaseModel):
    name: str | None = None
    phone: str | None = None


@router.get("/users")
async def list_users(admin: dict = Depends(require_role("admin"))):
    people = await db.users.find(IN_ENV, {"_id": 0}).to_list(1000)
    return {
        "roles": [r for r in ROLES if RANK[r] <= RANK[admin["role"]]],
        "users": sorted(
            ({**p, "role": effective_role(p.get("role"))} for p in people),
            key=lambda p: p.get("name") or "",
        ),
    }


class RoleIn(BaseModel):
    role: str


@router.patch("/users/{user_id}/role")
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(require_role("admin"))):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Not allowed")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    if (
        effective_role(target.get("role")) == "admin"
        and body.role != "admin"
        and await db.users.count_documents({"role": "admin", **IN_ENV}) <= 1
    ):
        raise HTTPException(status_code=409, detail="Keep at least one admin")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    return {"user_id": user_id, "role": body.role}


@router.patch("/users/{user_id}/contact")
async def update_contact(user_id: str, body: ContactIn, member: dict = Depends(current_member)):
    """Phone + display name: the person themself or an admin. Partner phones power the WhatsApp dispatch."""
    if member["role"] != "admin" and member["user_id"] != user_id:
        raise HTTPException(status_code=404, detail="Not found")
    updates = {k: v.strip() for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="Nothing to update")
    doc = await db.users.find_one_and_update(
        {"user_id": user_id}, {"$set": updates}, projection={"_id": 0}, return_document=ReturnDocument.AFTER
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Not found")
    return {**doc, "role": effective_role(doc.get("role"))}
