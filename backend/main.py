from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core import models, firebase as firebase_setup, legacy_routes, seed
from app.auth import router as auth_router
from app.cases import router as case_router
from app.analysis import router as analysis_router
from app.core.database import engine, check_database_connection, get_db_info
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("veritas")

# Create tables & ensure schema compatibility
models.Base.metadata.create_all(bind=engine)
seed.ensure_schema_columns()

# Initialize Firebase (graceful fallback if not configured)
firebase_setup.initialize_firebase()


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

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Enterprise v1 API sub-application
api_v1 = FastAPI(title="Veritas Enterprise API v1", version="1.0.0")
api_v1.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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
