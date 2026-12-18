import asyncio
import ipaddress
import os
import re
import socket
import time
import uuid
from typing import Any, Callable, List, Set
from cryptography.fernet import Fernet
from fastapi import HTTPException

# === Konfigurasi ===
STORAGE_DIR = os.path.realpath(os.getenv("STORAGE_DIR", os.path.abspath("storage")))
HISTORY_DIR = os.path.realpath(os.path.join(os.path.dirname(STORAGE_DIR), ".history"))
ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".xls", ".parquet"}
MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # Lapis 27: 50 MB

# === Lapis 26, 27, 28: Validasi Upload (Ekstensi, Magic Bytes, Ukuran, UUID Rename) ===
MAGIC_SIGNATURES = {
    ".xlsx": (b"PK\x03\x04",),
    ".xls": (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1",),
    ".parquet": (b"PAR1",),
}

def validate_and_rename_upload(filename: str, header_bytes: bytes, file_size: int) -> str:
    ext = os.path.splitext(filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Ekstensi file tidak diizinkan: {ext}")
    if file_size > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Ukuran file melebihi batas 50 MB.")
    sigs = MAGIC_SIGNATURES.get(ext)
    if sigs and not any(header_bytes.startswith(s) for s in sigs):
        raise HTTPException(status_code=400, detail="Isi file tidak cocok dengan ekstensinya.")
    # Lapis 28: Rename pakai UUID acak agar tidak bisa menimpa / path traversal via nama file
    return f"{uuid.uuid4().hex}{ext}"

# === Lapis 30: Cegah Formula / CSV Injection saat Export ===
FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")

def sanitize_csv_cell(value: Any) -> Any:
    if isinstance(value, str) and value.startswith(FORMULA_PREFIXES):
        return "'" + value
    return value

def sanitize_records_for_export(rows: List[dict]) -> List[dict]:
    return [{k: sanitize_csv_cell(v) for k, v in row.items()} for row in rows]

# === Lapis 31: Isolasi Folder .history/ per User ===
def get_user_history_dir(user_id: str, dataset_id: str) -> str:
    safe_uid = re.sub(r"[^a-zA-Z0-9_-]", "", str(user_id))
    safe_did = re.sub(r"[^a-zA-Z0-9_-]", "", str(dataset_id))
    path = os.path.realpath(os.path.join(HISTORY_DIR, safe_uid, safe_did))
    if not path.startswith(HISTORY_DIR + os.sep):
        raise HTTPException(status_code=403, detail="Akses direktori history tidak valid.")
    os.makedirs(path, exist_ok=True)
    return path

# === Lapis 32: Auto-Cleanup File Sementara (> max_age_hours) ===
def cleanup_old_files(base_dir: str = HISTORY_DIR, max_age_hours: int = 72) -> int:
    if not os.path.exists(base_dir):
        return 0
    now = time.time()
    cutoff = max_age_hours * 3600
    removed = 0
    for root, _, files in os.walk(base_dir):
        for fname in files:
            fpath = os.path.join(root, fname)
            try:
                if now - os.path.getmtime(fpath) > cutoff:
                    os.remove(fpath)
                    removed += 1
            except OSError:
                pass
    return removed

# === Lapis 33: Cegah SSRF pada db_connector ===
def assert_safe_db_host(host: str) -> str:
    host = (host or "").strip()
    if not host:
        raise HTTPException(status_code=400, detail="Host database tidak boleh kosong.")
    try:
        resolved_ips = {socket.gethostbyname(host)}
    except socket.gaierror:
        raise HTTPException(status_code=400, detail="Host database tidak dapat diresolusi.")
    for ip_str in resolved_ips:
        ip = ipaddress.ip_address(ip_str)
        if ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            raise HTTPException(status_code=403, detail="Koneksi ke alamat host internal/metadata diblokir.")
        if str(ip).startswith("169.254."):
            raise HTTPException(status_code=403, detail="Akses ke metadata cloud diblokir.")
    return host

# === Lapis 34: Timeout Operasi Berat / Polars ===
async def run_with_timeout(fn: Callable, *args, timeout_seconds: int = 30, **kwargs):
    try:
        return await asyncio.wait_for(asyncio.to_thread(fn, *args, **kwargs), timeout=timeout_seconds)
    except asyncio.TimeoutError:
        raise HTTPException(status_code=504, detail="Proses terlalu lama dan melebihi batas waktu.")

# === Lapis 41: Enkripsi Data Sensitif at Rest (Fernet / AES) ===
def _get_fernet() -> Fernet:
    key = os.getenv("FERNET_KEY")
    if not key:
        raise RuntimeError("FERNET_KEY belum diset di backend/.env")
    return Fernet(key.encode("utf-8"))

def encrypt_secret(plain_text: str) -> str:
    return _get_fernet().encrypt(plain_text.encode("utf-8")).decode("utf-8")

def decrypt_secret(cipher_text: str) -> str:
    return _get_fernet().decrypt(cipher_text.encode("utf-8")).decode("utf-8")

# === Lapis 42: Masking Data Rahasia di Log ===
SECRET_PATTERNS = re.compile(r"(password|token|secret|authorization|cookie)\s*[:=]\s*['\"]?[^'\"\s,;]+", re.IGNORECASE)

def mask_secrets_in_text(text: str) -> str:
    return SECRET_PATTERNS.sub(r"\1=***MASKED***", text or "")

# === Lapis 43: Masking Kolom Sensitif di Preview ===
DEFAULT_SENSITIVE_COLS: Set[str] = {"nik", "ktp", "password", "email", "no_hp", "telepon", "phone", "rekening"}

def mask_sensitive_rows(rows: List[dict], sensitive_cols: Set[str] = DEFAULT_SENSITIVE_COLS) -> List[dict]:
    masked = []
    for row in rows:
        new_row = {}
        for k, v in row.items():
            if k.lower() in sensitive_cols and v is not None:
                s = str(v)
                new_row[k] = (s[:2] + "***" + s[-2:]) if len(s) > 4 else "***"
            else:
                new_row[k] = v
        masked.append(new_row)
    return masked
