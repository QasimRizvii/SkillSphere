import os
from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for the SkillSphere AI Python service."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    service_name: str = "skillsphere-ai-service"
    version: str = "0.1.0"
    environment: str = Field(default="development", alias="NODE_ENV")
    ai_service_port: int = Field(default=8000, alias="AI_SERVICE_PORT")
    web_url: str = Field(default="http://localhost:5173", alias="WEB_URL")
    api_url: str = Field(default="http://localhost:4000", alias="API_URL")
    ai_provider: str = Field(default="none", alias="AI_PROVIDER")
    ai_model: str = Field(default="unconfigured", alias="AI_MODEL")
    ai_api_key: str = Field(default="", alias="AI_API_KEY")
    ai_provider_base_url: str = Field(default="", alias="AI_PROVIDER_BASE_URL")
    ai_allow_deterministic_fallback: bool = Field(
        default=False, alias="AI_ALLOW_DETERMINISTIC_FALLBACK"
    )
    ai_service_internal_secret: str = Field(
        default="dev_only_internal_ai_service_secret_min_32_chars",
        alias="AI_SERVICE_INTERNAL_SECRET",
    )
    ai_max_input_tokens: int = Field(default=2000, alias="AI_MAX_INPUT_TOKENS")
    ai_max_output_tokens: int = Field(default=800, alias="AI_MAX_OUTPUT_TOKENS")
    ai_request_timeout_seconds: float = Field(default=15.0, alias="AI_REQUEST_TIMEOUT_SECONDS")
    log_level: str = Field(default="info", alias="LOG_LEVEL")

    @property
    def has_configured_provider(self) -> bool:
        """Return True only when an external AI provider and non-placeholder key are configured."""
        return (
            self.ai_provider.lower() not in {"", "none", "mock", "fallback"}
            and bool(self.ai_api_key.strip())
            and not self.ai_api_key.strip().startswith("replace_with_")
        )

    @property
    def allow_fallback_provider(self) -> bool:
        """Allow deterministic test fallback only when explicitly enabled or during test suites."""
        return (
            self.ai_allow_deterministic_fallback
            or self.environment.lower() == "test"
            or bool(os.getenv("PYTEST_CURRENT_TEST"))
        )

    @property
    def resolved_base_url(self) -> str:
        if self.ai_provider_base_url.strip():
            return self.ai_provider_base_url.strip().rstrip("/")
        if self.ai_provider.lower() == "gemini":
            return "https://generativelanguage.googleapis.com/v1beta/openai"
        return "https://api.openai.com/v1"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
