import os
import re
import time
import uuid
import bcrypt
import jwt
import pyotp
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any, Set
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, Request, status

load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))

ENV = os.getenv("ENV", "development").lower()
JWT_SECRET = os.getenv("JWT_SECRET", "dev-only-change-me")
JWT_REFRESH_SECRET = os.getenv("JWT_REFRESH_SECRET", "dev-only-refresh-change-me")
ACCESS_EXPIRE_MIN = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "15"))
REFRESH_EXPIRE_DAYS = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))
STORAGE_DIR = os.path.realpath(os.getenv("STORAGE_DIR", os.path.abspath("storage")))
ALGORITHM = "HS256"

# Store sementara (di produksi pindahkan ke Redis / Database)
REVOKED_JTIS: Set[str] = set()
FAILED_ATTEMPTS: Dict[str, list] = {}   # key -> [timestamps]
LOCKED_UNTIL: Dict[str, float] = {}     # key -> unix timestamp
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_SECONDS = 15 * 60

# === Lapis 1: Password Hashing (bcrypt) ===
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False

# === Lapis 9: Password Policy ===
def validate_password_policy(password: str) -> None:
    if len(password) < 10:
        raise HTTPException(status_code=400, detail="Password minimal 10 karakter.")
    if not re.search(r"[A-Z]", password) or not re.search(r"[a-z]", password):
        raise HTTPException(status_code=400, detail="Password wajib mengandung huruf besar dan kecil.")
    if not re.search(r"\d", password) or not re.search(r"[^A-Za-z0-9]", password):
        raise HTTPException(status_code=400, detail="Password wajib mengandung angka dan simbol.")

# === Lapis 6: Account Lockout Sementara ===
def check_lockout(identifier: str) -> None:
    until = LOCKED_UNTIL.get(identifier, 0)
    if time.time() < until:
        sisa = int((until - time.time()) // 60) + 1
        raise HTTPException(
            status_code=429,
            detail=f"Terlalu banyak percobaan gagal. Coba lagi dalam {sisa} menit.",
        )

def record_failed_attempt(identifier: str) -> None:
    now = time.time()
    recent = [t for t in FAILED_ATTEMPTS.get(identifier, []) if now - t < LOCKOUT_SECONDS]
    recent.append(now)
    FAILED_ATTEMPTS[identifier] = recent
    if len(recent) >= MAX_FAILED_ATTEMPTS:
        LOCKED_UNTIL[identifier] = now + LOCKOUT_SECONDS
        FAILED_ATTEMPTS.pop(identifier, None)

def reset_failed_attempts(identifier: str) -> None:
    FAILED_ATTEMPTS.pop(identifier, None)
    LOCKED_UNTIL.pop(identifier, None)

# === Lapis 3 & 4: JWT Access/Refresh + Rotasi & Revokasi ===
def create_access_token(user_id: str, username: str, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "username": username,
        "role": role,
        "type": "access",
        "jti": str(uuid.uuid4()),
        "iat": now,
        "exp": now + timedelta(minutes=ACCESS_EXPIRE_MIN),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=ALGORITHM)

def create_refresh_token(user_id: str, username: str, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "username": username,
        "role": role,
        "type": "refresh",
        "jti": str(uuid.uuid4()),
        "iat": now,
        "exp": now + timedelta(days=REFRESH_EXPIRE_DAYS),
    }
    return jwt.encode(payload, JWT_REFRESH_SECRET, algorithm=ALGORITHM)

def revoke_token(jti: Optional[str]) -> None:
    if jti:
        REVOKED_JTIS.add(jti)

def decode_token(token: str, token_type: str = "access") -> Dict[str, Any]:
    secret = JWT_SECRET if token_type == "access" else JWT_REFRESH_SECRET
    try:
        payload = jwt.decode(token, secret, algorithms=[ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sesi telah berakhir. Silakan login ulang.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token tidak valid.")

    if payload.get("type") != token_type or payload.get("jti") in REVOKED_JTIS:
        raise HTTPException(status_code=401, detail="Token tidak valid atau sudah dicabut.")
    return payload

# === Lapis 7: MFA / 2FA (TOTP) ===
def generate_totp_secret() -> str:
    return pyotp.random_base32()

def verify_totp_code(secret: str, code: str) -> bool:
    return pyotp.TOTP(secret).verify(code, valid_window=1)

# === Lapis 11 & 14: Auth Guard & Ekstraksi Token (Header / Cookie) ===
def get_current_user(request: Request) -> Dict[str, Any]:
    token = None
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header.split(" ", 1)[1].strip()
    elif request.cookies.get("access_token"):
        token = request.cookies.get("access_token")

    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Autentikasi diperlukan.")
    return decode_token(token, token_type="access")

# === Lapis 12: RBAC ===
def require_roles(*allowed_roles: str):
    def checker(user: Dict[str, Any] = Depends(get_current_user)):
        if user.get("role") not in allowed_roles:
            raise HTTPException(status_code=403, detail="Anda tidak memiliki hak akses untuk aksi ini.")
        return user
    return checker

# === Lapis 13: Anti-IDOR ===
def assert_owner_or_admin(resource_owner_id: str, user: Dict[str, Any]) -> None:
    if user.get("role") != "admin" and str(resource_owner_id) != str(user.get("sub")):
        raise HTTPException(status_code=403, detail="Akses ke resource ini ditolak.")

# === Lapis 19: Validasi Query SQL Read-Only (Anti-SQLi DQL/DML) ===
FORBIDDEN_SQL = re.compile(
    r"\b(DROP|DELETE|UPDATE|INSERT|ALTER|TRUNCATE|CREATE|GRANT|REVOKE|EXEC|EXECUTE|ATTACH|DETACH|COPY|PRAGMA)\b",
    re.IGNORECASE,
)

def assert_readonly_sql(query: str) -> str:
    cleaned = query.strip()
    if not cleaned.upper().startswith(("SELECT", "WITH")):
        raise HTTPException(status_code=400, detail="Hanya query SELECT/WITH (read-only) yang diizinkan.")
    if ";" in cleaned.rstrip(";"):
        raise HTTPException(status_code=400, detail="Multi-statement SQL tidak diizinkan.")
    if FORBIDDEN_SQL.search(cleaned):
        raise HTTPException(status_code=400, detail="Kata kunci SQL terlarang terdeteksi.")
    return cleaned

# === Lapis 25: Cegah Path Traversal ===
def safe_file_path(file_path: str) -> str:
    if not file_path:
        raise HTTPException(status_code=400, detail="Path file tidak boleh kosong.")
    real_target = os.path.realpath(file_path)
    if not (real_target == STORAGE_DIR or real_target.startswith(STORAGE_DIR + os.sep)):
        raise HTTPException(status_code=403, detail="Akses file di luar direktori storage ditolak.")
    return real_target
