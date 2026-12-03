from app.core.config import Settings
from app.schemas.health import HealthStatusResponse


def get_health_status(settings: Settings) -> HealthStatusResponse:
    """Build the runtime health payload from current AI service settings."""
    return HealthStatusResponse.build(
        service=settings.service_name,
        environment=settings.environment,
        version=settings.version,
        ai_provider=settings.ai_provider,
        ai_provider_configured=settings.has_configured_provider,
    )

