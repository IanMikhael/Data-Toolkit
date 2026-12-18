import json
import os
import time
from collections import deque
from datetime import datetime, timezone

LOG_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "logs")
AUDIT_FILE = os.path.join(LOG_DIR, "audit.jsonl")

# Lapis 49: Deteksi lonjakan 401/403/500 dalam 60 detik terakhir
_ERROR_TIMESTAMPS = deque()
ANOMALY_WINDOW_SEC = 60
ANOMALY_THRESHOLD = 20

def write_audit_log(
    method: str,
    path: str,
    status_code: int,
    client_ip: str,
    user: str = "anonymous",
) -> None:
    os.makedirs(LOG_DIR, exist_ok=True)
    record = {
        "ts": datetime.now(timezone.utc).isoformat(),
        "user": user,
        "ip": client_ip,
        "method": method,
        "path": path,
        "status": status_code,
    }
    with open(AUDIT_FILE, "a", encoding="utf-8") as f:
        f.write(json.dumps(record) + "\n")

    if status_code in (401, 403, 500):
        now = time.time()
        _ERROR_TIMESTAMPS.append(now)
        while _ERROR_TIMESTAMPS and now - _ERROR_TIMESTAMPS[0] > ANOMALY_WINDOW_SEC:
            _ERROR_TIMESTAMPS.popleft()
        if len(_ERROR_TIMESTAMPS) >= ANOMALY_THRESHOLD:
            # Ganti dengan webhook Telegram / email alert saat produksi
            print(f"[SECURITY ALERT] Lonjakan error {len(_ERROR_TIMESTAMPS)}x dalam {ANOMALY_WINDOW_SEC}s! Terakhir: {client_ip} -> {path} ({status_code})")
