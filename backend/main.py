from contextlib import asynccontextmanager
import logging
import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from app.core import models, firebase as firebase_setup, legacy_routes, seed
from app.core.rate_limit import SlidingWindowRateLimiter
from app.auth import router as auth_router
from app.cases import router as case_router
from app.analysis import router as analysis_router
from app.core.database import engine, check_database_connection, get_db_info

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("veritas")

# Create tables & ensure schema compatibility
models.Base.metadata.create_all(bind=engine)
seed.ensure_schema_columns()

# Initialize Firebase (graceful fallback if not configured)
firebase_setup.initialize_firebase()


def _build_allowed_origins() -> list[str]:
    origins = [
        "https://veritas-legal-teal.vercel.app",
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ]
    for env_var in ("VERCEL_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
        val = (os.getenv(env_var) or "").strip()
        if val:
            origin = val if val.startswith("http") else f"https://{val}"
            if origin not in origins:
                origins.append(origin)
    custom = (os.getenv("ALLOWED_ORIGINS") or "").strip()
    if custom:
        for item in custom.split(","):
            cleaned = item.strip().rstrip("/")
            if cleaned and cleaned != "*" and cleaned not in origins:
                origins.append(cleaned)
    return origins


ALLOWED_ORIGINS = _build_allowed_origins()


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload"
        )
        return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting Veritas Legal Intelligence Platform...")
    check_database_connection()
    seed.seed_initial_data()
    logger.info("All Veritas enterprise systems operational")
    yield


app = FastAPI(
    title="Veritas Legal Intelligence API - Enterprise v2",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(SlidingWindowRateLimiter)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
)

# Mount Enterprise v1 API sub-application
# Note: SecurityHeadersMiddleware & SlidingWindowRateLimiter run once at root `app` level.
api_v1 = FastAPI(title="Veritas Enterprise API v1", version="1.0.0")
api_v1.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
)
api_v1.include_router(auth_router.router)
api_v1.include_router(case_router.router)
api_v1.include_router(analysis_router.router)
api_v1.include_router(legacy_routes.router)

app.mount("/api/v1", api_v1)


@app.get("/")
async def root():
    return {"message": "Welcome to Veritas Legal Intelligence API - Modular Monolith v2"}


@app.get("/health")
async def health_check():
    db_info = get_db_info()
    return {
        "status": "healthy",
        "architecture": "modular_monolith",
        "ai_engine": "Veritas-XAI-Ensemble-v2",
        "database": db_info,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
