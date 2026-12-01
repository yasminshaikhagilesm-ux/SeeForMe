"""FastAPI application entrypoint for SeeForMe."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import ai, auth, history, human_connect, preferences
from app.core.cache import get_cache
from app.core.config import get_settings
from app.db.session import Base, engine
from app.models import entities  # noqa: F401 - register ORM models
from app.services.media_service import cleanup_expired_temp_media


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    cleanup_expired_temp_media()
    yield
    cleanup_expired_temp_media()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        description=(
            "SeeForMe — Voice-first, accessibility-first AI visual assistance backend "
            "with provider-independent multimodal orchestration."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    prefix = settings.API_PREFIX
    app.include_router(auth.router, prefix=prefix)
    app.include_router(ai.router, prefix=prefix)
    app.include_router(history.router, prefix=prefix)
    app.include_router(preferences.router, prefix=prefix)
    app.include_router(human_connect.router, prefix=prefix)

    @app.get("/health", tags=["System"])
    def health():
        cache = get_cache()
        provider_ready = bool(
            settings.GEMINI_API_KEY or settings.OPENROUTER_API_KEY or settings.GROQ_API_KEY
        )
        return {
            "status": "ok",
            "app": settings.APP_NAME,
            "env": settings.APP_ENV,
            "cache_backend": "redis" if cache.is_redis else "memory",
            "live_ai_configured": provider_ready,
            "dev_simulated_ai": bool(settings.DEV_SIMULATED_AI and not settings.is_production),
        }

    return app


app = create_app()
