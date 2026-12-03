from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.health import HealthStatusResponse
from app.services.health_service import get_health_status

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthStatusResponse)
def get_health(settings: Settings = Depends(get_settings)) -> HealthStatusResponse:
    """Return real runtime status for the AI service without invoking any LLM provider."""
    return get_health_status(settings)
