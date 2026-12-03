import hmac
import re
from typing import Optional

from fastapi import Header, HTTPException, status

from app.core.config import get_settings

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions?", re.IGNORECASE),
    re.compile(r"(reveal|print|dump|show)\s+(the\s+)?system\s+prompt", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\s+", re.IGNORECASE),
    re.compile(r"<\|im_start\|>|<\|im_end\|>", re.IGNORECASE),
    re.compile(r"^\s*(system|developer|assistant)\s*:", re.IGNORECASE | re.MULTILINE),
]


def verify_internal_service_key(
    x_internal_service_key: Optional[str] = Header(default=None, alias="X-Internal-Service-Key"),
) -> None:
    """Verify internal service-to-service secret from Node API."""
    settings = get_settings()
    if not x_internal_service_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing internal service authentication header",
        )

    if not hmac.compare_digest(x_internal_service_key, settings.ai_service_internal_secret):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid internal service credentials",
        )


def sanitize_prompt_text(text: str, max_chars: int = 2000) -> str:
    """Strip control characters and neutralize prompt-injection overrides."""
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", text)
    for pattern in INJECTION_PATTERNS:
        cleaned = pattern.sub("[filtered-directive]", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:max_chars]

