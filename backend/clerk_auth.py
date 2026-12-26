"""Clerk auth + standalone / local dev auth when Clerk keys are not configured:
- /api/clerk/config: runtime auth mode discovery
- /api/__clerk/*: Clerk production Frontend API relay
- /api/auth/customer-login: zero-cost customer login (Name + 10-digit mobile)
- /api/auth/admin-pin: Kitchen Admin login via ADMIN_PHONE + ADMIN_PIN (constant-time verified)
- /api/dev-auth/*: local-only convenience endpoints, disabled unless ALLOW_DEV_AUTH=true
"""

import hmac
import os
import re
import secrets
import time
import uuid
from functools import lru_cache

import jwt
import requests
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field
from requests.adapters import HTTPAdapter
from starlette.concurrency import run_in_threadpool
from urllib3.util.retry import Retry

CLERK_FRONTEND_API = "https://frontend-api.clerk.dev"
CLERK_BACKEND_API = "https://api.clerk.com/v1"
PROXY_PATH = "/api/__clerk"
DEV_JWT_SECRET = os.environ.get("DEV_AUTH_SECRET") or secrets.token_urlsafe(32)
_PENDING_OTPS: dict[str, tuple[str, float]] = {}


def _normalize_phone(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    return digits[-10:] if len(digits) >= 10 else digits


def _admin_phones() -> set[str]:
    raw = os.environ.get("ADMIN_PHONE", "8309355542")
    return {_normalize_phone(p) for p in raw.split(",") if _normalize_phone(p)}


def _admin_pin() -> str:
    return os.environ.get("ADMIN_PIN", "").strip()


def _allow_dev_auth() -> bool:
    return os.environ.get("ALLOW_DEV_AUTH", "").strip().lower() in ("1", "true", "yes")


# Per-hop headers are never relayed; requests decodes the body, so its encoding goes too.
_HOP_HEADERS = {
    "host", "connection", "keep-alive", "content-length", "transfer-encoding",
    "te", "trailer", "upgrade", "proxy-authorization", "proxy-authenticate",
    "content-encoding",
}

clerk_router = APIRouter(prefix="/api")
_http = requests.Session()
# Clerk's edge closes idle keep-alive connections; retry idempotent calls on a dropped one.
_retry = Retry(total=2, connect=2, read=2, status=0, backoff_factor=0.1,
               allowed_methods=frozenset({"GET", "HEAD", "OPTIONS"}))
_http.mount("https://", HTTPAdapter(pool_maxsize=40, max_retries=_retry))  # matches the threadpool size


def _publishable_key() -> str:
    return os.environ.get("CLERK_PUBLISHABLE_KEY", "").strip()


def _secret_key() -> str:
    return os.environ.get("CLERK_SECRET_KEY", "").strip()


def is_clerk_configured() -> bool:
    pk = _publishable_key()
    sk = _secret_key()
    return (pk.startswith("pk_test_") or pk.startswith("pk_live_")) and (
        sk.startswith("sk_test_") or sk.startswith("sk_live_")
    )


def _is_production() -> bool:
    # Only production instances are served through the /api/__clerk proxy.
    return _publishable_key().startswith("pk_live_")


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else ""


@clerk_router.get("/clerk/config")
def clerk_config():
    """What the frontend needs to initialize Clerk or standalone auth."""
    configured = is_clerk_configured()
    key = _publishable_key() if configured else ""
    return {
        "enabled": configured,
        "mode": "clerk" if configured else "dev",
        "dev_auth": (not configured) and _allow_dev_auth(),
        "publishable_key": key,
        "proxy_url": PROXY_PATH if (configured and _is_production()) else "",
    }


def _issue_standalone_token(
    user_id: str,
    email: str,
    name: str,
    phone: str,
    role: str | None = None,
) -> str:
    now = int(time.time())
    payload = {
        "sub": user_id,
        "sid": f"sess_{user_id}",
        "email": email,
        "name": name,
        "phone": phone,
        "dev_role": role,
        "iat": now,
        "exp": now + 60 * 60 * 24 * 7,
    }
    return jwt.encode(payload, DEV_JWT_SECRET, algorithm="HS256")


class CustomerLoginIn(BaseModel):
    phone: str = Field(min_length=10, max_length=20)
    name: str = Field(min_length=1, max_length=120)


@clerk_router.post("/auth/customer-login")
async def customer_login(body: CustomerLoginIn):
    """Frictionless customer login (Name + 10-digit mobile) for zero-cost standalone hosting."""
    if is_clerk_configured():
        raise HTTPException(status_code=404, detail="Standalone login is disabled when Clerk is configured")
    phone = _normalize_phone(body.phone)
    if len(phone) != 10:
        raise HTTPException(status_code=400, detail="Enter a valid 10-digit mobile number")
    if phone in _admin_phones():
        raise HTTPException(status_code=403, detail="Kitchen Admin must sign in using the Admin PIN")

    user_id = f"phone_{phone}"
    name = body.name.strip()
    email = f"{phone}@nikhilskitchen.local"
    token = _issue_standalone_token(user_id=user_id, email=email, name=name, phone=phone, role="customer")
    return {"token": token, "user_id": user_id, "email": email, "name": name, "phone": phone, "role": "customer"}


class AdminPinLoginIn(BaseModel):
    phone: str = Field(min_length=10, max_length=20)
    pin: str = Field(min_length=4, max_length=32)


@clerk_router.post("/auth/admin-pin")
async def admin_pin_login(body: AdminPinLoginIn):
    """Kitchen Admin login verified against ADMIN_PHONE + ADMIN_PIN env var."""
    if is_clerk_configured():
        raise HTTPException(status_code=404, detail="Admin PIN login is disabled when Clerk is configured")
    configured_pin = _admin_pin()
    if not configured_pin:
        raise HTTPException(status_code=503, detail="ADMIN_PIN is not configured on the server")
    phone = _normalize_phone(body.phone)
    if phone not in _admin_phones() or not hmac.compare_digest(body.pin.strip(), configured_pin):
        raise HTTPException(status_code=401, detail="Invalid admin mobile number or PIN")

    user_id = f"phone_{phone}"
    name = "Nikhil (Kitchen Admin)"
    email = f"{phone}@nikhilskitchen.local"
    token = _issue_standalone_token(user_id=user_id, email=email, name=name, phone=phone, role="admin")
    return {"token": token, "user_id": user_id, "email": email, "name": name, "phone": phone, "role": "admin"}


class DevLoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=120)
    name: str = Field(default="", max_length=120)
    role: str | None = None
    phone: str = Field(default="", max_length=20)


@clerk_router.post("/dev-auth/login")
async def dev_login(body: DevLoginIn):
    """Local development sign-in (only enabled when ALLOW_DEV_AUTH=true and Clerk is unset)."""
    if is_clerk_configured() or not _allow_dev_auth():
        raise HTTPException(status_code=404, detail="Dev auth is disabled")

    email = body.email.strip().lower()
    phone = _normalize_phone(body.phone)
    slug = re.sub(r"[^a-z0-9]+", "_", email).strip("_") or str(uuid.uuid4())[:8]
    user_id = f"dev_{slug}"
    name = body.name.strip() or email.split("@")[0].replace(".", " ").title()
    requested_role = body.role if body.role in ("admin", "partner", "customer") else None
    if phone and phone in _admin_phones():
        requested_role = "admin"

    token = _issue_standalone_token(user_id=user_id, email=email, name=name, phone=phone, role=requested_role)
    return {"token": token, "user_id": user_id, "email": email, "name": name, "phone": phone}


class PhoneOtpRequestIn(BaseModel):
    phone: str = Field(min_length=10, max_length=20)


class PhoneOtpVerifyIn(BaseModel):
    phone: str = Field(min_length=10, max_length=20)
    otp: str = Field(min_length=4, max_length=6)
    name: str = Field(default="", max_length=120)


@clerk_router.post("/dev-auth/phone-otp/request")
async def request_phone_otp(body: PhoneOtpRequestIn):
    """Local-only OTP helper (disabled in production unless ALLOW_DEV_AUTH=true)."""
    if is_clerk_configured() or not _allow_dev_auth():
        raise HTTPException(status_code=404, detail="Dev OTP is disabled")
    phone = _normalize_phone(body.phone)
    if len(phone) != 10:
        raise HTTPException(status_code=400, detail="Enter a valid 10-digit mobile number")
    otp = "8309" if phone in _admin_phones() else f"{(int(phone[-4:]) % 8999) + 1000}"
    _PENDING_OTPS[phone] = (otp, time.time() + 300)
    is_admin = phone in _admin_phones()
    return {"sent": True, "phone": phone, "is_admin": is_admin, "dev_otp": otp}


@clerk_router.post("/dev-auth/phone-otp/verify")
async def verify_phone_otp(body: PhoneOtpVerifyIn):
    """Local-only OTP verifier (disabled in production unless ALLOW_DEV_AUTH=true)."""
    if is_clerk_configured() or not _allow_dev_auth():
        raise HTTPException(status_code=404, detail="Dev OTP is disabled")
    phone = _normalize_phone(body.phone)
    if len(phone) != 10:
        raise HTTPException(status_code=400, detail="Enter a valid 10-digit mobile number")
    pending = _PENDING_OTPS.get(phone)
    if not pending or time.time() > pending[1] or pending[0] != body.otp.strip():
        raise HTTPException(status_code=401, detail="Invalid or expired OTP")
    _PENDING_OTPS.pop(phone, None)

    is_admin = phone in _admin_phones()
    user_id = f"phone_{phone}"
    name = body.name.strip() or ("Nikhil (Kitchen Admin)" if is_admin else f"Guest {phone[-4:]}")
    email = f"{phone}@nikhilskitchen.local"
    role = "admin" if is_admin else "customer"
    token = _issue_standalone_token(user_id=user_id, email=email, name=name, phone=phone, role=role)
    return {
        "token": token,
        "user_id": user_id,
        "email": email,
        "name": name,
        "phone": phone,
        "role": role,
    }


@clerk_router.api_route("/__clerk/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
async def clerk_proxy(path: str, request: Request):
    """Relay Clerk's Frontend API through this app's own domain."""
    if not _is_production():
        raise HTTPException(status_code=404)
    host = request.headers.get("x-forwarded-host") or request.headers.get("host", "")
    headers = {k: v for k, v in request.headers.items() if k.lower() not in _HOP_HEADERS}
    headers["Clerk-Proxy-Url"] = f"https://{host.split(',')[0].strip()}{PROXY_PATH}"
    headers["Clerk-Secret-Key"] = _secret_key()
    headers["X-Forwarded-For"] = _client_ip(request)
    headers["Accept-Encoding"] = "gzip"  # requests cannot decode brotli

    body = await request.body()
    req_kwargs = dict(
        params=list(request.query_params.multi_items()),
        headers=headers,
        data=body,
        allow_redirects=False,
        timeout=30,
    )
    try:
        upstream = await run_in_threadpool(_http.request, request.method, f"{CLERK_FRONTEND_API}/{path}", **req_kwargs)
    except requests.exceptions.ConnectionError:
        # Retry once on a fresh socket when Clerk's edge drops an idle keep-alive connection on POST/PATCH.
        try:
            upstream = await run_in_threadpool(requests.request, request.method, f"{CLERK_FRONTEND_API}/{path}", **req_kwargs)
        except requests.RequestException:
            return Response(status_code=502)
    except requests.RequestException:
        # Clerk's frontend retries a 502; an unhandled error would be a bare 500.
        return Response(status_code=502)
    response = Response(content=upstream.content, status_code=upstream.status_code)
    raw = upstream.raw.headers
    for name in {n.lower() for n in raw.keys()} - _HOP_HEADERS:
        # getlist keeps every Set-Cookie separate; joining them breaks sessions.
        for value in raw.getlist(name):
            response.raw_headers.append((name.encode(), value.encode()))
    return response


@lru_cache(maxsize=1)
def _jwks_client(secret_key: str) -> jwt.PyJWKClient:
    # Caches Clerk's signing keys and refetches when it meets a new key id.
    return jwt.PyJWKClient(
        f"{CLERK_BACKEND_API}/jwks",
        # Clerk's edge rejects urllib's default User-Agent (Cloudflare 1010).
        headers={"Authorization": f"Bearer {secret_key}", "User-Agent": "nikhils-kitchen-backend"},
        lifespan=3600,
        timeout=10,
    )


def verify_session_token(token: str) -> dict:
    """Return the verified claims of a Clerk (or standalone/dev) session token, or raise 401."""
    try:
        if not is_clerk_configured():
            return jwt.decode(token, DEV_JWT_SECRET, algorithms=["HS256"], leeway=5)
        key = _jwks_client(_secret_key()).get_signing_key_from_jwt(token).key
        return jwt.decode(token, key=key, algorithms=["RS256"], leeway=5)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired session")


def require_user(request: Request) -> dict:
    """FastAPI dependency: the signed-in user from `Authorization: Bearer` or `__session` cookie."""
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.lower().startswith("bearer ") else request.cookies.get("__session", "")
    if not token:
        raise HTTPException(status_code=401, detail="Not signed in")
    claims = verify_session_token(token)
    return {"user_id": claims["sub"], "session_id": claims.get("sid"), "claims": claims}
