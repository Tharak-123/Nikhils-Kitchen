"""Roles: the role list lives in code (ships to Live on publish); each person's role
lives on their `users` doc keyed by Clerk user_id. Read roles only through
current_member / effective_role; guard routes with require_role."""

import os

import requests
from fastapi import Depends, HTTPException
from pymongo.errors import DuplicateKeyError

from clerk_auth import is_clerk_configured, require_user
from lib.db import db

# Highest first; keep `admin`.
ROLES = ["admin", "partner", "customer"]
DEFAULT_ROLE = "customer"
RETIRED_ROLES: dict[str, str] = {}  # removed role -> its replacement
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}

ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "development"
IN_ENV = {"env": {"$in": [ENV, "preview", None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def _clerk_user(user_id: str) -> dict:
    r = requests.get(
        f"https://api.clerk.com/v1/users/{user_id}",
        timeout=10,
        headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "nikhils-kitchen-backend"},
    )
    r.raise_for_status()
    return r.json()


def _clerk_profile(clerk_user: dict) -> dict:
    """Name + primary email, stored once at first sign-in so the app owns contact display."""
    names = [clerk_user.get("first_name"), clerk_user.get("last_name")]
    email = next(
        (e["email_address"] for e in clerk_user.get("email_addresses", [])
         if e.get("id") == clerk_user.get("primary_email_address_id")),
        "",
    )
    return {"name": " ".join(n for n in names if n) or email.split("@")[0], "email": email}


def _is_admin_from_clerk(clerk_user: dict) -> bool:
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    return any(
        e["email_address"].lower() in admins and (e.get("verification") or {}).get("status") == "verified"
        for e in clerk_user.get("email_addresses", [])
    )


async def current_member(user: dict = Depends(require_user)) -> dict:
    """The signed-in user's app profile: role re-read from the DB on every request."""
    uid = user["user_id"]
    claims = user.get("claims") or {}
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member is not None and member.get("role"):
        if member.get("env") != ENV:
            await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
        return {**member, "env": ENV, "role": effective_role(member["role"])}

    # First sign-in, or a user from before roles existed.
    if not is_clerk_configured():
        admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
        admin_phones = {
            "".join(ch for ch in p if ch.isdigit())[-10:]
            for p in os.environ.get("ADMIN_PHONE", "8309355542").split(",")
            if "".join(ch for ch in p if ch.isdigit())
        }
        email = str(claims.get("email", "")).lower()
        phone = "".join(ch for ch in str(claims.get("phone", "")) if ch.isdigit())[-10:]
        name = str(claims.get("name", "")) or (email.split("@")[0] if email else "Guest")
        dev_role = claims.get("dev_role")
        if email in admins or (phone and phone in admin_phones):
            role = "admin"
        elif dev_role in ROLES:
            role = dev_role
        else:
            role = DEFAULT_ROLE
        profile = {"name": name, "email": email, "phone": phone}
    else:
        role = DEFAULT_ROLE
        profile = {"name": "", "email": "", "phone": ""}
        try:
            clerk_user = _clerk_user(uid)
            if _is_admin_from_clerk(clerk_user):
                role = "admin"
            profile = {**_clerk_profile(clerk_user), "phone": ""}
        except Exception:  # Clerk briefly unreachable: sign in with blank contact fields
            pass

    await db.users.update_one(
        {"user_id": uid, "role": {"$in": [None, ""]}},
        {"$set": {"role": role, "env": ENV, **profile}},
    )
    try:
        await db.users.update_one(
            {"user_id": uid},
            {"$setOnInsert": {"user_id": uid, "role": role, "env": ENV, **profile}},
            upsert=True,
        )
    except DuplicateKeyError:  # concurrent first sign-in already created the doc
        pass
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    return {**member, "env": ENV, "role": effective_role(member.get("role"))}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(status_code=403, detail="Not allowed")
        return member
    return check
