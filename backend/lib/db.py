"""Shared Mongo handle — import `client`/`db` from here (server.py, routers, seed.py).
Automatically uses MongoDB when reachable, or falls back to a persistent local JSON store."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel, MongoClient

from lib.local_db import LocalClient, LocalDatabase

ROOT_DIR = Path(__file__).parent.parent
load_dotenv(ROOT_DIR / ".env")

logger = logging.getLogger(__name__)

mongo_url = os.environ.get("MONGO_URL", "mongodb://127.0.0.1:27017")
db_name = os.environ.get("DB_NAME", "nikhils_kitchen")


def _mongo_reachable(url: str) -> bool:
    if not url or url.startswith("local://"):
        return False
    probe = None
    try:
        probe = MongoClient(url, serverSelectionTimeoutMS=700, connectTimeoutMS=700)
        probe.admin.command("ping")
        return True
    except Exception:
        return False
    finally:
        if probe is not None:
            probe.close()


if _mongo_reachable(mongo_url):
    client = AsyncIOMotorClient(mongo_url)
    db = client[db_name]
    USING_LOCAL_DB = False
else:
    local_path = ROOT_DIR / ".local_db.json"
    logger.warning("MongoDB not reachable at %s — using local JSON database at %s", mongo_url, local_path)
    client = LocalClient(local_path)
    db = LocalDatabase(local_path)
    USING_LOCAL_DB = True

# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [IndexModel([("timestamp", DESCENDING)], name="timestamp_desc")],
    "menu_items": [IndexModel([("category", ASCENDING), ("name", ASCENDING)], name="category_name")],
    "orders": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("number", ASCENDING)], name="number", unique=True),
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created"),
        IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created"),
        IndexModel([("partner_id", ASCENDING), ("created_at", DESCENDING)], name="partner_created"),
    ],
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
    "settings": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)
