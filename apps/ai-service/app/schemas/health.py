from datetime import datetime, timezone
from typing import Literal
from pydantic import BaseModel


class HealthStatusResponse(BaseModel):
    """Response model for GET /health."""

    service: str
    status: Literal["healthy", "degraded", "unhealthy"]
    environment: str
    version: str
    ai_provider: str
    ai_provider_configured: bool
    timestamp: datetime

    @classmethod
    def build(
        cls,
        *,
        service: str,
        environment: str,
        version: str,
        ai_provider: str,
        ai_provider_configured: bool,
    ) -> "HealthStatusResponse":
        return cls(
            service=service,
            status="healthy",
            environment=environment,
            version=version,
            ai_provider=ai_provider,
            ai_provider_configured=ai_provider_configured,
            timestamp=datetime.now(timezone.utc),
        )

