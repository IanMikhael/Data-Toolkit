from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from slowapi import Limiter
from slowapi.util import get_remote_address
from app.core.security import (
    ENV,
    verify_password,
    check_lockout,
    record_failed_attempt,
    reset_failed_attempts,
    create_access_token,
    create_refresh_token,
    decode_token,
    revoke_token,
    verify_totp_code,
    get_current_user,
)
from app.core.users_store import find_by_username, find_by_id, sanitize_user

router = APIRouter(prefix="/api/auth", tags=["auth"])
limiter = Limiter(key_func=get_remote_address)
COOKIE_SECURE = ENV == "production"

class LoginRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)
    totp_code: Optional[str] = Field(default=None, max_length=6)

class ReauthRequest(BaseModel):
    password: str = Field(..., min_length=1, max_length=128)

@router.post("/login")
@limiter.limit("5/minute")
async def login(request: Request, payload: LoginRequest, response: Response):
    identifier = f"{get_remote_address(request)}:{payload.username.lower()}"
    check_lockout(identifier)

    user = find_by_username(payload.username)
    if not user or not verify_password(payload.password, user["password_hash"]):
        record_failed_attempt(identifier)
        raise HTTPException(status_code=401, detail="Username atau password salah.")

    if user.get("totp_secret"):
        if not payload.totp_code or not verify_totp_code(user["totp_secret"], payload.totp_code):
            record_failed_attempt(identifier)
            raise HTTPException(status_code=401, detail="Kode autentikator (2FA) tidak valid.")

    reset_failed_attempts(identifier)

    access = create_access_token(user["id"], user["username"], user["role"])
    refresh = create_refresh_token(user["id"], user["username"], user["role"])

    response.set_cookie(key="access_token", value=access, httponly=True, secure=COOKIE_SECURE, samesite="strict", max_age=900)
    response.set_cookie(key="refresh_token", value=refresh, httponly=True, secure=COOKIE_SECURE, samesite="strict", max_age=604800)
    return {"status": "success", "user": sanitize_user(user)}

@router.post("/refresh")
async def refresh_session(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="Refresh token tidak ditemukan.")
    payload = decode_token(token, token_type="refresh")
    revoke_token(payload.get("jti"))

    new_access = create_access_token(payload["sub"], payload["username"], payload["role"])
    new_refresh = create_refresh_token(payload["sub"], payload["username"], payload["role"])

    response.set_cookie(key="access_token", value=new_access, httponly=True, secure=COOKIE_SECURE, samesite="strict", max_age=900)
    response.set_cookie(key="refresh_token", value=new_refresh, httponly=True, secure=COOKIE_SECURE, samesite="strict", max_age=604800)
    return {"status": "success"}

@router.post("/logout")
async def logout(request: Request, response: Response):
    for cookie_name, t_type in [("access_token", "access"), ("refresh_token", "refresh")]:
        tok = request.cookies.get(cookie_name)
        if tok:
            try:
                revoke_token(decode_token(tok, t_type).get("jti"))
            except Exception:
                pass
        response.delete_cookie(cookie_name)
    return {"status": "success"}

@router.get("/me")
async def me(user=Depends(get_current_user)):
    rec = find_by_id(user["sub"])
    if not rec:
        raise HTTPException(status_code=401, detail="Akun tidak ditemukan.")
    return {"status": "success", "user": sanitize_user(rec)}

@router.post("/reauth")
async def reauthenticate(payload: ReauthRequest, user=Depends(get_current_user)):
    rec = find_by_id(user["sub"])
    if not rec or not verify_password(payload.password, rec["password_hash"]):
        raise HTTPException(status_code=401, detail="Password konfirmasi salah.")
    return {"status": "verified"}
