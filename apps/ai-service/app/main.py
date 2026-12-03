from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.health import router as health_router
from app.api.v1.router import router as ai_v1_router
from app.core.config import get_settings


def create_app() -> FastAPI:
    """Create and configure the SkillSphere AI FastAPI application."""
    settings = get_settings()

    application = FastAPI(
        title="SkillSphere AI Service",
        version=settings.version,
        description="Dedicated AI microservice foundation for SkillSphere AI.",
        docs_url="/docs" if settings.environment != "production" else None,
        redoc_url="/redoc" if settings.environment != "production" else None,
    )

    allowed_origins = [origin for origin in [settings.web_url, settings.api_url] if origin]
    application.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-Request-Id", "X-Internal-Service-Key"],
    )

    application.include_router(health_router)
    application.include_router(ai_v1_router)
    return application


app = create_app()
