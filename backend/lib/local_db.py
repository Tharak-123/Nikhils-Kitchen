"""Lightweight persistent JSON-backed Motor-compatible database fallback for local dev."""

from __future__ import annotations

import copy
import json
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from pymongo import ReturnDocument


def _encode(obj: Any) -> Any:
    if isinstance(obj, datetime):
        dt = obj if obj.tzinfo else obj.replace(tzinfo=timezone.utc)
        return {"__dt__": dt.isoformat()}
    if isinstance(obj, dict):
        return {k: _encode(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_encode(v) for v in obj]
    return obj


def _decode(obj: Any) -> Any:
    if isinstance(obj, dict):
        if "__dt__" in obj and len(obj) == 1:
            return datetime.fromisoformat(obj["__dt__"])
        return {k: _decode(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_decode(v) for v in obj]
    return obj


def _get_field(doc: dict[str, Any], path: str) -> tuple[bool, Any]:
    cur: Any = doc
    for part in path.split("."):
        if isinstance(cur, dict) and part in cur:
            cur = cur[part]
        else:
            return False, None
    return True, cur


def _set_field(doc: dict[str, Any], path: str, value: Any) -> None:
    parts = path.split(".")
    cur = doc
    for part in parts[:-1]:
        if part not in cur or not isinstance(cur[part], dict):
            cur[part] = {}
        cur = cur[part]
    cur[parts[-1]] = copy.deepcopy(value)


def _norm_cmp(a: Any, b: Any) -> tuple[Any, Any]:
    if isinstance(a, datetime) and isinstance(b, datetime):
        a_utc = a if a.tzinfo else a.replace(tzinfo=timezone.utc)
        b_utc = b if b.tzinfo else b.replace(tzinfo=timezone.utc)
        return a_utc, b_utc
    return a, b


def _matches(doc: dict[str, Any], query: dict[str, Any] | None) -> bool:
    if not query:
        return True
    for key, cond in query.items():
        if key == "$and":
            if not all(_matches(doc, sub) for sub in cond):
                return False
            continue
        if key == "$or":
            if not any(_matches(doc, sub) for sub in cond):
                return False
            continue
        found, val = _get_field(doc, key)
        if isinstance(cond, dict) and any(k.startswith("$") for k in cond):
            for op, target in cond.items():
                if op == "$in":
                    if val not in target:
                        return False
                elif op == "$nin":
                    if val in target:
                        return False
                elif op == "$ne":
                    if val == target:
                        return False
                elif op == "$exists":
                    if bool(target) != found:
                        return False
                elif op in ("$gte", "$gt", "$lte", "$lt"):
                    if not found or val is None:
                        return False
                    a, b = _norm_cmp(val, target)
                    if op == "$gte" and not (a >= b):
                        return False
                    if op == "$gt" and not (a > b):
                        return False
                    if op == "$lte" and not (a <= b):
                        return False
                    if op == "$lt" and not (a < b):
                        return False
        else:
            if val != cond:
                return False
    return True


def _project(doc: dict[str, Any], projection: dict[str, Any] | None) -> dict[str, Any]:
    out = copy.deepcopy(doc)
    if not projection:
        return out
    excludes = [k for k, v in projection.items() if not v]
    includes = [k for k, v in projection.items() if v]
    if includes:
        res = {k: out[k] for k in includes if k in out}
        if projection.get("_id", 1) and "_id" in out:
            res["_id"] = out["_id"]
        return res
    for k in excludes:
        out.pop(k, None)
    return out


def _apply_update(doc: dict[str, Any], update: dict[str, Any], is_insert: bool) -> None:
    if "$set" in update:
        for k, v in update["$set"].items():
            _set_field(doc, k, v)
    if is_insert and "$setOnInsert" in update:
        for k, v in update["$setOnInsert"].items():
            _set_field(doc, k, v)
    if "$inc" in update:
        for k, v in update["$inc"].items():
            _, cur = _get_field(doc, k)
            _set_field(doc, k, (cur or 0) + v)


def _eval_expr(doc: dict[str, Any], expr: Any) -> Any:
    if isinstance(expr, str) and expr.startswith("$"):
        _, val = _get_field(doc, expr[1:])
        return val
    if not isinstance(expr, dict):
        return expr
    if "$cond" in expr:
        cond, then_val, else_val = expr["$cond"]
        return _eval_expr(doc, then_val) if _eval_expr(doc, cond) else _eval_expr(doc, else_val)
    if "$and" in expr:
        return all(bool(_eval_expr(doc, sub)) for sub in expr["$and"])
    if "$or" in expr:
        return any(bool(_eval_expr(doc, sub)) for sub in expr["$or"])
    if "$gte" in expr:
        a, b = _norm_cmp(_eval_expr(doc, expr["$gte"][0]), _eval_expr(doc, expr["$gte"][1]))
        return a is not None and b is not None and a >= b
    if "$eq" in expr:
        a, b = _norm_cmp(_eval_expr(doc, expr["$eq"][0]), _eval_expr(doc, expr["$eq"][1]))
        return a == b
    if "$in" in expr:
        needle = _eval_expr(doc, expr["$in"][0])
        haystack = _eval_expr(doc, expr["$in"][1])
        return needle in haystack
    return expr


class _UpdateResult:
    def __init__(self, matched: int, modified: int, upserted_id: Any = None):
        self.matched_count = matched
        self.modified_count = modified
        self.upserted_id = upserted_id


class _DeleteResult:
    def __init__(self, deleted: int):
        self.deleted_count = deleted


class _InsertOneResult:
    def __init__(self, inserted_id: Any):
        self.inserted_id = inserted_id


class LocalCursor:
    def __init__(self, docs: list[dict[str, Any]]):
        self._docs = docs
        self._sort_spec: list[tuple[str, int]] = []

    def sort(self, key_or_list: str | list[tuple[str, int]], direction: int = 1) -> "LocalCursor":
        if isinstance(key_or_list, str):
            self._sort_spec = [(key_or_list, direction)]
        else:
            self._sort_spec = list(key_or_list)
        return self

    async def to_list(self, length: int | None = None) -> list[dict[str, Any]]:
        docs = list(self._docs)
        for key, direction in reversed(self._sort_spec):
            docs.sort(
                key=lambda d: (
                    _get_field(d, key)[1] is None,
                    _get_field(d, key)[1] if _get_field(d, key)[1] is not None else "",
                ),
                reverse=(direction < 0),
            )
        if length is not None:
            docs = docs[:length]
        return docs


class LocalAggregateCursor:
    def __init__(self, rows: list[dict[str, Any]]):
        self._rows = rows

    async def to_list(self, length: int | None = None) -> list[dict[str, Any]]:
        return self._rows[:length] if length is not None else list(self._rows)


class LocalCollection:
    def __init__(self, db: "LocalDatabase", name: str):
        self._db = db
        self._name = name

    async def create_indexes(self, models: list[Any]) -> None:
        return None

    def find(
        self,
        query: dict[str, Any] | None = None,
        projection: dict[str, Any] | None = None,
    ) -> LocalCursor:
        docs = self._db._read_collection(self._name)
        matched = [_project(d, projection) for d in docs if _matches(d, query)]
        return LocalCursor(matched)

    async def find_one(
        self,
        query: dict[str, Any] | None = None,
        projection: dict[str, Any] | None = None,
    ) -> dict[str, Any] | None:
        docs = self._db._read_collection(self._name)
        for d in docs:
            if _matches(d, query):
                return _project(d, projection)
        return None

    async def insert_one(self, doc: dict[str, Any]) -> _InsertOneResult:
        def op(docs: list[dict[str, Any]]) -> Any:
            new_doc = copy.deepcopy(doc)
            new_doc.setdefault("_id", str(uuid.uuid4()))
            docs.append(new_doc)
            return _InsertOneResult(new_doc["_id"])

        return self._db._mutate_collection(self._name, op)

    async def update_one(
        self,
        query: dict[str, Any],
        update: dict[str, Any],
        upsert: bool = False,
    ) -> _UpdateResult:
        def op(docs: list[dict[str, Any]]) -> _UpdateResult:
            for d in docs:
                if _matches(d, query):
                    _apply_update(d, update, is_insert=False)
                    return _UpdateResult(1, 1)
            if upsert:
                new_doc: dict[str, Any] = {}
                for k, v in query.items():
                    if not k.startswith("$") and not (isinstance(v, dict) and any(sk.startswith("$") for sk in v)):
                        _set_field(new_doc, k, v)
                new_doc.setdefault("_id", str(uuid.uuid4()))
                _apply_update(new_doc, update, is_insert=True)
                docs.append(new_doc)
                return _UpdateResult(0, 0, upserted_id=new_doc["_id"])
            return _UpdateResult(0, 0)

        return self._db._mutate_collection(self._name, op)

    async def find_one_and_update(
        self,
        query: dict[str, Any],
        update: dict[str, Any],
        projection: dict[str, Any] | None = None,
        upsert: bool = False,
        return_document: Any = ReturnDocument.BEFORE,
    ) -> dict[str, Any] | None:
        def op(docs: list[dict[str, Any]]) -> dict[str, Any] | None:
            for d in docs:
                if _matches(d, query):
                    before = _project(d, projection)
                    _apply_update(d, update, is_insert=False)
                    return _project(d, projection) if return_document == ReturnDocument.AFTER else before
            if upsert:
                new_doc: dict[str, Any] = {}
                for k, v in query.items():
                    if not k.startswith("$") and not (isinstance(v, dict) and any(sk.startswith("$") for sk in v)):
                        _set_field(new_doc, k, v)
                new_doc.setdefault("_id", str(uuid.uuid4()))
                _apply_update(new_doc, update, is_insert=True)
                docs.append(new_doc)
                return _project(new_doc, projection) if return_document == ReturnDocument.AFTER else None
            return None

        return self._db._mutate_collection(self._name, op)

    async def delete_one(self, query: dict[str, Any]) -> _DeleteResult:
        def op(docs: list[dict[str, Any]]) -> _DeleteResult:
            for idx, d in enumerate(docs):
                if _matches(d, query):
                    docs.pop(idx)
                    return _DeleteResult(1)
            return _DeleteResult(0)

        return self._db._mutate_collection(self._name, op)

    async def count_documents(self, query: dict[str, Any] | None = None) -> int:
        docs = self._db._read_collection(self._name)
        return sum(1 for d in docs if _matches(d, query))

    def aggregate(self, pipeline: list[dict[str, Any]]) -> LocalAggregateCursor:
        docs = self._db._read_collection(self._name)
        rows = copy.deepcopy(docs)
        for stage in pipeline:
            if "$match" in stage:
                rows = [r for r in rows if _matches(r, stage["$match"])]
            elif "$group" in stage:
                spec = stage["$group"]
                group_key_expr = spec.get("_id")
                groups: dict[Any, list[dict[str, Any]]] = {}
                for r in rows:
                    key = _eval_expr(r, group_key_expr) if group_key_expr is not None else None
                    groups.setdefault(key, []).append(r)
                out_rows: list[dict[str, Any]] = []
                for key, members in groups.items():
                    row: dict[str, Any] = {"_id": key}
                    for field, acc in spec.items():
                        if field == "_id":
                            continue
                        if "$sum" in acc:
                            total = 0
                            for m in members:
                                val = _eval_expr(m, acc["$sum"])
                                if isinstance(val, (int, float)):
                                    total += val
                            row[field] = total
                    out_rows.append(row)
                rows = out_rows
            elif "$sort" in stage:
                for key, direction in reversed(list(stage["$sort"].items())):
                    rows.sort(key=lambda r: r.get(key) or "", reverse=(direction < 0))
        return LocalAggregateCursor(rows)


class LocalDatabase:
    def __init__(self, path: Path):
        self._path = path
        self._lock = threading.RLock()
        self._data: dict[str, list[dict[str, Any]]] = {}
        self._mtime: float = -1.0
        self._load_locked()

    def _load_locked(self) -> None:
        if self._path.exists():
            mtime = self._path.stat().st_mtime
            if mtime != self._mtime:
                raw = self._path.read_text(encoding="utf-8")
                self._data = _decode(json.loads(raw)) if raw.strip() else {}
                self._mtime = mtime
        else:
            self._data = {}

    def _save_locked(self) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self._path.with_suffix(".tmp")
        tmp.write_text(json.dumps(_encode(self._data), indent=2), encoding="utf-8")
        tmp.replace(self._path)
        self._mtime = self._path.stat().st_mtime

    def _read_collection(self, name: str) -> list[dict[str, Any]]:
        with self._lock:
            self._load_locked()
            return copy.deepcopy(self._data.get(name, []))

    def _mutate_collection(self, name: str, fn: Any) -> Any:
        with self._lock:
            self._load_locked()
            docs = self._data.setdefault(name, [])
            result = fn(docs)
            self._save_locked()
            return result

    def __getitem__(self, name: str) -> LocalCollection:
        return LocalCollection(self, name)

    def __getattr__(self, name: str) -> LocalCollection:
        if name.startswith("_"):
            raise AttributeError(name)
        return LocalCollection(self, name)


class LocalClient:
    def __init__(self, path: Path):
        self._path = path

    def __getitem__(self, _name: str) -> LocalDatabase:
        return LocalDatabase(self._path)

    def close(self) -> None:
        return None
