from pydantic_settings import BaseSettings
from pydantic import Field, field_validator
from typing import Literal
import os


def _default_database_url() -> str:
    for env_key in ("DATABASE_URL", "POSTGRES_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL_NON_POOLING", "NEON_DATABASE_URL"):
        val = os.getenv(env_key)
        if val and val.strip():
            return val.strip()
    # On Vercel serverless without an attached Postgres yet, use /tmp writable SQLite demo DB
    if os.getenv("VERCEL"):
        return "sqlite:////tmp/veritas_demo.db"
    return "sqlite:///./sql_app.db"


def _default_environment() -> str:
    env = (os.getenv("ENVIRONMENT") or "").strip().lower()
    if env in ("development", "staging", "production"):
        return env
    if os.getenv("VERCEL_ENV") == "production":
        return "production"
    if os.getenv("VERCEL_ENV") == "preview":
        return "staging"
    return "development"


class DatabaseSettings(BaseSettings):
    """
    Enterprise-grade database configuration with strict validation.
    Designed for B2B SaaS legal intelligence systems.
    """
    DATABASE_URL: str = Field(
        default_factory=_default_database_url,
        description="PostgreSQL connection string (or SQLite for dev/demo)",
    )
    ENVIRONMENT: Literal["development", "staging", "production"] = Field(
        default_factory=_default_environment,
        description="Deployment environment",
    )

    # Pool Configuration (Auto-scaled based on environment)
    DB_POOL_SIZE: int = Field(default=20, ge=5, le=100)
    DB_MAX_OVERFLOW: int = Field(default=10, ge=0, le=50)
    DB_POOL_RECYCLE: int = Field(default=1800, description="Connection recycle time in seconds")

    # SSL Configuration
    DB_SSL_MODE: str | None = Field(default=None, description="PostgreSQL SSL mode override")
    DB_SSL_ROOT_CERT: str | None = Field(default=None, description="Path to SSL root certificate")

    @field_validator("DATABASE_URL")
    @classmethod
    def validate_database_url(cls, v: str) -> str:
        if not v:
            return _default_database_url()
        # Vercel serverless filesystem is read-only outside /tmp; redirect relative SQLite paths safely
        if os.getenv("VERCEL") and v.startswith("sqlite:") and "/tmp/" not in v:
            return "sqlite:////tmp/veritas_demo.db"
        return v

    @field_validator("DATABASE_URL")
    @classmethod
    def forbid_sqlite_in_production(cls, v: str, info) -> str:
        env = info.data.get("ENVIRONMENT", "development")
        if env == "production" and v.startswith("sqlite") and not os.getenv("VERCEL"):
            raise RuntimeError(
                "CRITICAL: SQLite is forbidden in production environment. "
                "Legal intelligence systems require PostgreSQL for data integrity."
            )
        return v

    def get_pool_size(self) -> int:
        if self.ENVIRONMENT == "production":
            return max(self.DB_POOL_SIZE, 30)
        elif self.ENVIRONMENT == "staging":
            return max(self.DB_POOL_SIZE, 15)
        return self.DB_POOL_SIZE

    def get_ssl_mode(self) -> str:
        if self.DB_SSL_MODE:
            return self.DB_SSL_MODE
        return "require" if self.ENVIRONMENT == "production" else "prefer"

    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"
