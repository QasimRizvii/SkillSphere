import json
from typing import Any

import httpx

from app.core.config import Settings
from app.core.security import sanitize_prompt_text
from app.prompts.templates import build_delimited_tutor_prompt
from app.providers.base import BaseAIProvider, estimate_tokens
from app.providers.fallback_provider import FallbackDeterministicProvider
from app.schemas.ai import (
    TutorChatRequest,
    TutorChatResponse,
)


class OpenAICompatibleProvider(FallbackDeterministicProvider):
    """Calls any configured OpenAI-compatible chat completions endpoint; falls back gracefully on failure."""

    def __init__(self, settings: Settings) -> None:
        super().__init__()
        self.settings = settings
        self.provider_name = settings.ai_provider
        self.model_name = settings.ai_model
        self.base_url = (
            settings.ai_provider_base_url.rstrip("/")
            if settings.ai_provider_base_url
            else "https://api.openai.com/v1"
        )

    async def _call_chat_completion(self, system_prompt: str, user_prompt: str) -> tuple[str, int, int] | None:
        headers = {
            "Authorization": f"Bearer {self.settings.ai_api_key}",
            "Content-Type": "application/json",
        }
        payload: dict[str, Any] = {
            "model": self.settings.ai_model,
            "max_tokens": self.settings.ai_max_output_tokens,
            "temperature": 0.3,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        try:
            async with httpx.AsyncClient(timeout=self.settings.ai_request_timeout_seconds) as client:
                res = await client.post(f"{self.base_url}/chat/completions", headers=headers, json=payload)
                res.raise_for_status()
                body = res.json()
                text = str(body["choices"][0]["message"]["content"]).strip()
                usage = body.get("usage", {})
                t_in = int(usage.get("prompt_tokens", estimate_tokens(user_prompt)))
                t_out = int(usage.get("completion_tokens", estimate_tokens(text)))
                return text, t_in, t_out
        except (httpx.HTTPError, KeyError, IndexError, ValueError, json.JSONDecodeError):
            return None

    async def tutor_chat(self, req: TutorChatRequest) -> TutorChatResponse:
        clean_query = sanitize_prompt_text(req.message)
        citations = self.retriever.retrieve(clean_query, req.course_context, top_k=3)
        sys_prompt, user_prompt = build_delimited_tutor_prompt(
            clean_query,
            [f"{c.source_title}: {c.snippet}" for c in citations],
            req.lesson_title,
        )
        live = await self._call_chat_completion(sys_prompt, user_prompt)
        if live is None:
            return await super().tutor_chat(req)

        reply, t_in, t_out = live
        return TutorChatResponse(
            reply=reply,
            citations=citations,
            tokens_input=t_in,
            tokens_output=t_out,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )


def get_ai_provider(settings: Settings) -> BaseAIProvider:
    if settings.has_configured_provider and settings.ai_provider.lower() in {"openai", "openai_compatible"}:
        return OpenAICompatibleProvider(settings)
    return FallbackDeterministicProvider()

