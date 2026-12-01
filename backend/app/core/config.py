"""Application configuration using Pydantic Settings."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables or .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "SeeForMe API"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_PREFIX: str = "/api/v1"
    CORS_ORIGINS: str = "http://localhost:8081,http://localhost:19006,http://localhost:3000"

    # Security
    JWT_SECRET_KEY: str = "dev-insecure-secret-change-me-before-production-0000"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7

    # Persistence & Caching
    DATABASE_URL: str = "sqlite:///./seeforme_local.db"
    REDIS_URL: str = "memory://"

    # Media & Limits
    MAX_UPLOAD_MB: int = 8
    TEMP_MEDIA_DIR: str = "./tmp_media"
    TEMP_MEDIA_TTL_SECONDS: int = 300
    RATE_LIMIT_PER_MINUTE: int = 60

    # AI Providers (Free-tier defaults; keys strictly server-side)
    AI_PRIMARY_PROVIDER: str = "gemini"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    GROQ_API_KEY: str = ""
    GROQ_STT_MODEL: str = "whisper-large-v3-turbo"
    GROQ_LLM_MODEL: str = "llama-3.3-70b-versatile"

    OPENROUTER_API_KEY: str = ""
    OPENROUTER_MODEL: str = "google/gemini-2.0-flash-exp:free"

    OCR_SPACE_API_KEY: str = ""

    # Explicit development fallback (must remain false in production)
    DEV_SIMULATED_AI: bool = True

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_MB * 1024 * 1024

    @property
    def temp_media_path(self) -> Path:
        path = Path(self.TEMP_MEDIA_DIR)
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
