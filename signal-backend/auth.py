"""
Sign up / sign in for SignalWire, stored in SQLite (db.py). No extra packages needed.

  POST /api/auth/signup   {email, password}  -> {token, user}
  POST /api/auth/login    {email, password}  -> {token, user}
  GET  /api/auth/me       (Authorization: Bearer <token>) -> {user}
  POST /api/auth/logout   (Authorization: Bearer <token>) -> {ok}

Passwords are hashed with scrypt (never stored as text). Login tokens are random, and only a hash of
each token is stored, so a copy of the database cannot be used to log in.
"""
import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import time
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel

from db import get_conn

router = APIRouter(prefix="/api/auth", tags=["auth"])

SESSION_DAYS = int(os.getenv("SESSION_DAYS", "7"))
MIN_PASSWORD = 8
MAX_PASSWORD = 128
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
FMT = "%Y-%m-%dT%H:%M:%SZ"

# ---- passwords ----
_SCRYPT = dict(n=2 ** 14, r=8, p=1, dklen=32)


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, **_SCRYPT)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, salt_hex, digest_hex = stored.split("$")
        if scheme != "scrypt":
            return False
        digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), **_SCRYPT)
        return hmac.compare_digest(digest.hex(), digest_hex)
    except (ValueError, TypeError):
        return False


_DUMMY_HASH = hash_password("not-a-real-password")   # used so unknown emails take the same time as wrong passwords


# ---- sessions ----
def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def create_session(conn, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    expires = (_now() + timedelta(days=SESSION_DAYS)).strftime(FMT)
    conn.execute("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
                 (_hash_token(token), user_id, expires))
    return token


def _bearer(authorization: Optional[str]) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Not signed in.")
    return authorization[7:].strip()


def current_user(authorization: Optional[str] = Header(default=None)):
    token = _bearer(authorization)
    with get_conn() as conn:
        row = conn.execute(
            "SELECT u.id, u.email, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id "
            "WHERE s.token_hash = ? AND s.expires_at > ?",
            (_hash_token(token), _now().strftime(FMT))).fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="Your session has expired. Please sign in again.")
    return {"id": row["id"], "email": row["email"], "createdAt": row["created_at"]}


# ---- simple brute-force guard (in memory, resets when the server restarts) ----
_attempts: dict = {}
MAX_FAILS, WINDOW = 5, 15 * 60


def _check_rate(key: str):
    now = time.time()
    fails = [t for t in _attempts.get(key, []) if now - t < WINDOW]
    _attempts[key] = fails
    if len(fails) >= MAX_FAILS:
        raise HTTPException(status_code=429, detail="Too many attempts. Try again in 15 minutes.")


def _record_fail(key: str):
    _attempts.setdefault(key, []).append(time.time())


# ---- routes ----
class Credentials(BaseModel):
    email: str
    password: str


def _clean_email(email: str) -> str:
    email = (email or "").strip().lower()
    if len(email) > 254 or not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Enter a valid email address.")
    return email


@router.post("/signup")
def signup(body: Credentials):
    email = _clean_email(body.email)
    if not (MIN_PASSWORD <= len(body.password) <= MAX_PASSWORD):
        raise HTTPException(status_code=400,
                            detail=f"Password must be {MIN_PASSWORD} to {MAX_PASSWORD} characters.")
    pw_hash = hash_password(body.password)
    try:
        with get_conn() as conn:
            cur = conn.execute("INSERT INTO users (email, password_hash) VALUES (?, ?)", (email, pw_hash))
            user_id = cur.lastrowid
            token = create_session(conn, user_id)
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    return {"token": token, "user": {"id": user_id, "email": email}}


@router.post("/login")
def login(body: Credentials, request: Request):
    email = (body.email or "").strip().lower()
    key = f"{request.client.host if request.client else '?'}|{email}"
    _check_rate(key)
    with get_conn() as conn:
        row = conn.execute("SELECT id, email, password_hash FROM users WHERE email = ?", (email,)).fetchone()
        ok = verify_password(body.password, row["password_hash"] if row else _DUMMY_HASH)
        if not row or not ok:
            _record_fail(key)
            raise HTTPException(status_code=401, detail="Incorrect email or password.")
        token = create_session(conn, row["id"])
    _attempts.pop(key, None)
    return {"token": token, "user": {"id": row["id"], "email": row["email"]}}


@router.get("/me")
def me(user=Depends(current_user)):
    return {"user": user}


@router.post("/logout")
def logout(authorization: Optional[str] = Header(default=None)):
    token = _bearer(authorization)
    with get_conn() as conn:
        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (_hash_token(token),))
    return {"ok": True}