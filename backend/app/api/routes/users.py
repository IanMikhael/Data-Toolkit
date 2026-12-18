from typing import List, Literal, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.core.security import hash_password, require_roles, validate_password_policy
from app.core.users_store import (
    ALL_MENUS,
    create_user,
    find_by_username,
    load_users,
    sanitize_user,
    save_users,
)

router = APIRouter(
    prefix="/api/users",
    tags=["users"],
    dependencies=[Depends(require_roles("admin"))],
)

class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=6, max_length=128)
    role: Literal["admin", "editor", "viewer"] = "viewer"
    permissions: List[str] = Field(default_factory=lambda: ["home"])

class UserUpdate(BaseModel):
    username: Optional[str] = Field(default=None, min_length=3, max_length=64)
    password: Optional[str] = Field(default=None, min_length=6, max_length=128)
    role: Optional[Literal["admin", "editor", "viewer"]] = None
    permissions: Optional[List[str]] = None

@router.get("/")
def list_users():
    return {"status": "success", "users": [sanitize_user(u) for u in load_users()], "available_menus": ALL_MENUS}

@router.post("/")
def add_user(payload: UserCreate):
    if find_by_username(payload.username):
        raise HTTPException(status_code=400, detail="Username sudah terdaftar.")
    validate_password_policy(payload.password)
    user = create_user(payload.username, payload.password, payload.role, payload.permissions)
    return {"status": "success", "user": user}

@router.put("/{user_id}")
def update_user(user_id: str, payload: UserUpdate):
    users = load_users()
    target = next((u for u in users if str(u["id"]) == str(user_id)), None)
    if not target:
        raise HTTPException(status_code=404, detail="Akun tidak ditemukan.")

    if payload.username and payload.username.lower() != target["username"].lower():
        if any(u["username"].lower() == payload.username.lower() for u in users):
            raise HTTPException(status_code=400, detail="Username sudah digunakan akun lain.")
        target["username"] = payload.username.strip()

    if payload.password:
        validate_password_policy(payload.password)
        target["password_hash"] = hash_password(payload.password)

    if payload.role:
        target["role"] = payload.role

    if payload.permissions is not None:
        target["permissions"] = [p for p in payload.permissions if p in ALL_MENUS]

    save_users(users)
    return {"status": "success", "user": sanitize_user(target)}

@router.delete("/{user_id}")
def delete_user(user_id: str, current_user=Depends(require_roles("admin"))):
    if str(user_id) == str(current_user.get("sub")):
        raise HTTPException(status_code=400, detail="Tidak bisa menghapus akun sendiri yang sedang login.")
    users = load_users()
    new_users = [u for u in users if str(u["id"]) != str(user_id)]
    if len(new_users) == len(users):
        raise HTTPException(status_code=404, detail="Akun tidak ditemukan.")
    save_users(new_users)
    return {"status": "success", "message": "Akun berhasil dihapus."}
