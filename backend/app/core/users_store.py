import json
import os
import uuid
from typing import Any, Dict, List, Optional
from app.core.security import hash_password

USERS_FILE = os.path.join(os.path.dirname(__file__), "..", "..", "data", "users.json")

ALL_MENUS = [
    "home",
    "data-explorer",
    "databases",
    "analysis",
    "visualization",
    "automation",
    "projects",
    "settings",
]

ROLE_DEFAULT_PERMISSIONS = {
    "admin": ALL_MENUS,
    "editor": ["home", "data-explorer", "databases", "analysis", "visualization", "automation", "projects"],
    "viewer": ["home", "data-explorer", "visualization"],
}

def _ensure_file() -> None:
    os.makedirs(os.path.dirname(USERS_FILE), exist_ok=True)
    if not os.path.exists(USERS_FILE):
        admin_user = os.getenv("ADMIN_USERNAME", "admin")
        admin_pass = os.getenv("ADMIN_PASSWORD", "Masbang14!")
        seed = [
            {
                "id": "1",
                "username": admin_user,
                "password_hash": hash_password(admin_pass),
                "role": "admin",
                "permissions": ALL_MENUS,
                "totp_secret": os.getenv("ADMIN_TOTP_SECRET") or None,
            }
        ]
        save_users(seed)

def load_users() -> List[Dict[str, Any]]:
    _ensure_file()
    with open(USERS_FILE, "r", encoding="utf-8") as f:
        return json.load(f)

def save_users(users: List[Dict[str, Any]]) -> None:
    os.makedirs(os.path.dirname(USERS_FILE), exist_ok=True)
    with open(USERS_FILE, "w", encoding="utf-8") as f:
        json.dump(users, f, indent=2)

def find_by_username(username: str) -> Optional[Dict[str, Any]]:
    for u in load_users():
        if u["username"].lower() == username.lower():
            return u
    return None

def find_by_id(user_id: str) -> Optional[Dict[str, Any]]:
    for u in load_users():
        if str(u["id"]) == str(user_id):
            return u
    return None

def sanitize_user(user: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": user["id"],
        "username": user["username"],
        "role": user["role"],
        "permissions": user.get("permissions", ROLE_DEFAULT_PERMISSIONS.get(user["role"], ["home"])),
    }

def create_user(username: str, password: str, role: str, permissions: List[str]) -> Dict[str, Any]:
    users = load_users()
    new_user = {
        "id": str(uuid.uuid4())[:8],
        "username": username.strip(),
        "password_hash": hash_password(password),
        "role": role,
        "permissions": [p for p in permissions if p in ALL_MENUS],
        "totp_secret": None,
    }
    users.append(new_user)
    save_users(users)
    return sanitize_user(new_user)
