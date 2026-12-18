from app.core.audit import write_audit_log
import os
from fastapi import Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from app.api.routes import auth, users
from app.core.security import ENV

from fastapi.middleware.gzip import GZipMiddleware
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import datasets, cleaning, sql, analysis, db_connector
from app.database import init_db

init_db()

app = FastAPI(
    docs_url=None if ENV == "production" else "/docs",
    redoc_url=None if ENV == "production" else "/redoc",title="Data Toolkit API", version="1.0.0")

app.add_middleware(GZipMiddleware, minimum_size=1000)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(datasets.router, prefix="/api/datasets", tags=["Datasets"])
app.include_router(cleaning.router, prefix="/api/cleaning", tags=["Cleaning"])
app.include_router(sql.router, prefix="/api/sql", tags=["SQL Workspace"])
app.include_router(analysis.router, prefix="/api/analysis", tags=["Analysis & Aggregation"])
app.include_router(db_connector.router, prefix="/api/db", tags=["Database Connector"])

@app.get("/api/health")
def health_check():
    return {"status": "success"}

# === SECURITY HARDENING (LAPIS 10, 20, 22, 23, 24) ===
app.state.limiter = auth.limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

allowed_origins = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-CSRF-Token"],
)

MAX_BODY_BYTES = 50 * 1024 * 1024

@app.middleware("http")
async def security_middleware(request: Request, call_next):
    cl = request.headers.get("content-length")
    if cl and int(cl) > MAX_BODY_BYTES:
        return JSONResponse(status_code=413, content={"detail": "Ukuran request melebihi batas 50 MB."})
    response = await call_next(request)
    if ENV == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"detail": "Terjadi kesalahan internal pada server."})

app.include_router(auth.router)
app.include_router(users.router)

# === SECURITY HEADERS, CSP & AUDIT TRAIL (LAPIS 37, 38, 48, 49) ===
@app.middleware("http")
async def headers_and_audit_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "img-src 'self' data: https:; "
        "style-src 'self' 'unsafe-inline'; "
        "script-src 'self' 'unsafe-inline'; "
        "connect-src 'self' http://localhost:5173 http://127.0.0.1:8000;"
    )
    client_ip = request.client.host if request.client else "unknown"
    write_audit_log(
        method=request.method,
        path=request.url.path,
        status_code=response.status_code,
        client_ip=client_ip,
    )
    return response
