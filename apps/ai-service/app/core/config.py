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
    log_level: str = Field(default="info", alias="LOG_LEVEL")

    @property
    def has_configured_provider(self) -> bool:
        """Return True only when an external AI provider and non-placeholder key are configured."""
        return (
            self.ai_provider.lower() not in {"", "none"}
            and bool(self.ai_api_key)
            and not self.ai_api_key.startswith("replace_with_")
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()

