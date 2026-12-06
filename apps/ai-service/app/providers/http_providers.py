import json
from typing import Any

import httpx
from fastapi import HTTPException

from app.core.config import Settings
from app.core.security import sanitize_prompt_text
from app.prompts.templates import build_delimited_tutor_prompt
from app.providers.base import BaseAIProvider, estimate_tokens
from app.providers.fallback_provider import FallbackDeterministicProvider
from app.schemas.ai import (
    AssessmentAssistRequest,
    AssessmentAssistResponse,
    ProgressInsightsRequest,
    ProgressInsightsResponse,
    QuizDraftQuestionOut,
    QuizGenerateRequest,
    QuizGenerateResponse,
    RecommendationItemOut,
    RecommendationsRequest,
    RecommendationsResponse,
    RoadmapMilestoneOut,
    RoadmapRequest,
    RoadmapResponse,
    SkillGapItemOut,
    SkillGapRequest,
    SkillGapResponse,
    StudyPlanRequest,
    StudyPlanResponse,
    StudyScheduleBlockOut,
    TopicExplainRequest,
    TopicExplainResponse,
    TutorChatRequest,
    TutorChatResponse,
    TutorHistoryItem,
)


def _strip_json_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


class OpenAICompatibleProvider(FallbackDeterministicProvider):
    """Calls any configured OpenAI-compatible or Gemini OpenAI-compat endpoint across all AI features."""

    def __init__(self, settings: Settings) -> None:
        super().__init__()
        self.settings = settings
        self.provider_name = settings.ai_provider
        self.model_name = settings.ai_model
        self.base_url = settings.resolved_base_url

    async def _call_chat_completion(
        self,
        system_prompt: str,
        user_prompt: str,
        history: list[TutorHistoryItem] | None = None,
        max_output_tokens: int | None = None,
        expect_json: bool = False,
    ) -> tuple[str, int, int] | None:
        headers = {
            "Authorization": f"Bearer {self.settings.ai_api_key}",
            "Content-Type": "application/json",
        }
        messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
        if history:
            for item in history[-6:]:
                messages.append(
                    {"role": item.role, "content": sanitize_prompt_text(item.content, 1000)}
                )
        messages.append({"role": "user", "content": user_prompt})

        payload: dict[str, Any] = {
            "model": self.settings.ai_model,
            "max_tokens": max_output_tokens or self.settings.ai_max_output_tokens,
            "temperature": 0.25 if expect_json else 0.35,
            "messages": messages,
        }
        if expect_json:
            payload["response_format"] = {"type": "json_object"}

        try:
            async with httpx.AsyncClient(timeout=self.settings.ai_request_timeout_seconds) as client:
                res = await client.post(
                    f"{self.base_url}/chat/completions", headers=headers, json=payload
                )
                res.raise_for_status()
                body = res.json()
                text = str(body["choices"][0]["message"]["content"]).strip()
                usage = body.get("usage", {})
                t_in = int(usage.get("prompt_tokens", estimate_tokens(user_prompt)))
                t_out = int(usage.get("completion_tokens", estimate_tokens(text)))
                return text, t_in, t_out
        except (httpx.HTTPError, KeyError, IndexError, ValueError, json.JSONDecodeError):
            return None

    async def _call_structured_json(
        self,
        system_prompt: str,
        user_prompt: str,
        max_output_tokens: int | None = None,
    ) -> tuple[dict[str, Any], int, int] | None:
        live = await self._call_chat_completion(
            system_prompt,
            user_prompt,
            max_output_tokens=max_output_tokens,
            expect_json=True,
        )
        if live is None:
            return None
        raw_text, t_in, t_out = live
        try:
            parsed = json.loads(_strip_json_fences(raw_text))
            if not isinstance(parsed, dict):
                return None
            return parsed, t_in, t_out
        except (json.JSONDecodeError, ValueError):
            return None

    def _raise_upstream_error(self) -> None:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "AI_SERVICE_UNAVAILABLE",
                "message": "External AI provider did not return a valid response. Check API key, model, and provider status.",
            },
        )

    async def tutor_chat(self, req: TutorChatRequest) -> TutorChatResponse:
        clean_query = sanitize_prompt_text(req.message)
        citations = self.retriever.retrieve(clean_query, req.course_context, top_k=3)
        sys_prompt, user_prompt = build_delimited_tutor_prompt(
            clean_query,
            [f"{c.source_title}: {c.snippet}" for c in citations],
            req.lesson_title,
        )
        live = await self._call_chat_completion(
            sys_prompt,
            user_prompt,
            history=req.history,
            max_output_tokens=req.max_output_tokens,
        )
        if live is None:
            if self.settings.allow_fallback_provider:
                return await super().tutor_chat(req)
            self._raise_upstream_error()

        assert live is not None
        reply, t_in, t_out = live
        return TutorChatResponse(
            reply=reply,
            citations=citations,
            tokens_input=t_in,
            tokens_output=t_out,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def generate_roadmap(self, req: RoadmapRequest) -> RoadmapResponse:
        goal = sanitize_prompt_text(req.goal, 300)
        role = sanitize_prompt_text(req.target_role, 120)
        sys_prompt = (
            "You are SkillSphere Curriculum Architect. Return strict JSON matching: "
            '{"summary": str, "milestones": [{"step_number": int, "title": str, "description": str, '
            '"estimated_hours": int, "recommended_course_ids": [str]}], '
            '"study_schedule": [{"day_label": str, "focus_topic": str, "duration_minutes": int}]}.'
        )
        courses_json = json.dumps(req.available_courses[:12])
        user_prompt = (
            f"Goal: {goal}\nTarget role: {role}\nLevel: {req.current_level}\n"
            f"Weekly hours: {req.weekly_hours}\nAvailable courses (use exact course_id values): {courses_json}"
        )
        structured = await self._call_structured_json(sys_prompt, user_prompt, req.max_output_tokens)
        if structured is None:
            if self.settings.allow_fallback_provider:
                return await super().generate_roadmap(req)
            self._raise_upstream_error()

        assert structured is not None
        data, t_in, t_out = structured
        milestones = [
            RoadmapMilestoneOut(
                step_number=int(m.get("step_number", idx + 1)),
                title=str(m.get("title", f"Milestone {idx + 1}")),
                description=str(m.get("description", "")),
                estimated_hours=max(1, int(m.get("estimated_hours", req.weekly_hours))),
                recommended_course_ids=[str(cid) for cid in m.get("recommended_course_ids", [])][:3],
            )
            for idx, m in enumerate(data.get("milestones", [])[:5])
        ]
        schedule = [
            StudyScheduleBlockOut(
                day_label=str(b.get("day_label", f"Day {idx + 1}")),
                focus_topic=str(b.get("focus_topic", goal)),
                duration_minutes=max(15, int(b.get("duration_minutes", 45))),
            )
            for idx, b in enumerate(data.get("study_schedule", [])[:5])
        ]
        if not milestones or not schedule:
            if self.settings.allow_fallback_provider:
                return await super().generate_roadmap(req)
            self._raise_upstream_error()

        return RoadmapResponse(
            summary=str(data.get("summary") or f"Personalized roadmap for {role}."),
            milestones=milestones,
            study_schedule=schedule,
            tokens_input=t_in,
            tokens_output=t_out,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def generate_study_plan(self, req: StudyPlanRequest) -> StudyPlanResponse:
        goal = sanitize_prompt_text(req.goal, 300)
        sys_prompt = (
            "You are SkillSphere Study Planner. Return strict JSON matching: "
            '{"summary": str, "study_schedule": [{"day_label": str, "focus_topic": str, "duration_minutes": int}]}.'
        )
        user_prompt = f"Goal: {goal}\nWeekly hours: {req.weekly_hours}\nActive courses: {', '.join(req.active_courses)}"
        structured = await self._call_structured_json(sys_prompt, user_prompt)
        if structured is None:
            if self.settings.allow_fallback_provider:
                return await super().generate_study_plan(req)
            self._raise_upstream_error()

        assert structured is not None
        data, t_in, t_out = structured
        schedule = [
            StudyScheduleBlockOut(
                day_label=str(b.get("day_label", "Session")),
                focus_topic=str(b.get("focus_topic", goal)),
                duration_minutes=max(15, int(b.get("duration_minutes", 45))),
            )
            for b in data.get("study_schedule", [])[:7]
        ]
        if not schedule:
            if self.settings.allow_fallback_provider:
                return await super().generate_study_plan(req)
            self._raise_upstream_error()

        return StudyPlanResponse(
            summary=str(data.get("summary") or f"Weekly {req.weekly_hours}-hour study cadence."),
            study_schedule=schedule,
            tokens_input=t_in,
            tokens_output=t_out,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def generate_quiz(self, req: QuizGenerateRequest) -> QuizGenerateResponse:
        focus = sanitize_prompt_text(req.topic_focus or req.lesson_title, 180)
        citations = self.retriever.retrieve(focus, req.course_context, top_k=3)
        ctx_text = "\n".join(f"{c.source_title}: {c.snippet}" for c in citations)
        sys_prompt = (
            "You are SkillSphere Assessment Designer. Return strict JSON matching: "
            '{"title": str, "description": str, "passing_score_percent": int, '
            '"questions": [{"prompt": str, "options": [str], "correct_option_index": int, "explanation": str}]}.'
        )
        user_prompt = (
            f"Course: {req.course_context.title}\nLesson: {req.lesson_title}\nFocus: {focus}\n"
            f"Difficulty: {req.difficulty}\nCount: {req.question_count}\nContext:\n{ctx_text}"
        )
        structured = await self._call_structured_json(sys_prompt, user_prompt, req.max_output_tokens)
        if structured is None:
            if self.settings.allow_fallback_provider:
                return await super().generate_quiz(req)
            self._raise_upstream_error()

        assert structured is not None
        data, t_in, t_out = structured
        questions: list[QuizDraftQuestionOut] = []
        for q in data.get("questions", [])[: req.question_count]:
            opts = [str(o) for o in q.get("options", [])][:6]
            if len(opts) < 2:
                continue
            idx = max(0, min(len(opts) - 1, int(q.get("correct_option_index", 0))))
            questions.append(
                QuizDraftQuestionOut(
                    prompt=str(q.get("prompt", "")),
                    options=opts,
                    correct_option_index=idx,
                    explanation=str(q.get("explanation", "")),
                )
            )
        if not questions:
            if self.settings.allow_fallback_provider:
                return await super().generate_quiz(req)
            self._raise_upstream_error()

        return QuizGenerateResponse(
            title=str(data.get("title") or f"{req.lesson_title} — Quiz"),
            description=str(data.get("description") or f"{req.difficulty.title()} assessment"),
            passing_score_percent=max(1, min(100, int(data.get("passing_score_percent", 70)))),
            questions=questions,
            tokens_input=t_in,
            tokens_output=t_out,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def assessment_assist(self, req: AssessmentAssistRequest) -> AssessmentAssistResponse:
        sys_prompt = (
            "You are SkillSphere Quiz Coach. For 'hint' mode NEVER reveal which option letter or text is correct. "
            'Return strict JSON: {"guidance": str, "key_concepts": [str]}.'
        )
        user_prompt = (
            f"Mode: {req.mode}\nLesson: {req.lesson_title}\nQuestion: {req.question_prompt}\n"
            f"Options: {json.dumps(req.options)}"
        )
        if req.mode == "explain_mistake":
            user_prompt += (
                f"\nSelected: {req.selected_option_text}\nCorrect: {req.correct_option_text}\n"
                f"Author explanation: {req.explanation}"
            )
        structured = await self._call_structured_json(sys_prompt, user_prompt)
        if structured is None:
            if self.settings.allow_fallback_provider:
                return await super().assessment_assist(req)
            self._raise_upstream_error()

        assert structured is not None
        data, t_in, t_out = structured
        guidance = str(data.get("guidance") or "").strip()
        if not guidance:
            if self.settings.allow_fallback_provider:
                return await super().assessment_assist(req)
            self._raise_upstream_error()

        return AssessmentAssistResponse(
            mode=req.mode,
            guidance=guidance,
            key_concepts=[str(k) for k in data.get("key_concepts", [req.lesson_title])][:5],
            tokens_input=t_in,
            tokens_output=t_out,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def explain_topic(self, req: TopicExplainRequest) -> TopicExplainResponse:
        topic = sanitize_prompt_text(req.topic, 200)
        citations = self.retriever.retrieve(topic, req.course_context, top_k=2)
        ctx = "\n".join(f"{c.source_title}: {c.snippet}" for c in citations)
        sys_prompt = (
            "You are SkillSphere Concept Explainer. Return strict JSON matching: "
            '{"explanation": str, "key_takeaways": [str], "examples": [str], "next_steps": [str]}.'
        )
        user_prompt = f"Topic: {topic}\nDepth: {req.difficulty}\nContext:\n{ctx or 'General curriculum'}"
        structured = await self._call_structured_json(sys_prompt, user_prompt, req.max_output_tokens)
        if structured is None:
            if self.settings.allow_fallback_provider:
                return await super().explain_topic(req)
            self._raise_upstream_error()

        assert structured is not None
        data, t_in, t_out = structured
        return TopicExplainResponse(
            topic=topic,
            difficulty=req.difficulty,
            explanation=str(data.get("explanation") or ""),
            key_takeaways=[str(x) for x in data.get("key_takeaways", [])][:5],
            examples=[str(x) for x in data.get("examples", [])][:4],
            next_steps=[str(x) for x in data.get("next_steps", [])][:4],
            tokens_input=t_in,
            tokens_output=t_out,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def recommend_courses(self, req: RecommendationsRequest) -> RecommendationsResponse:
        sys_prompt = (
            "You are SkillSphere Recommendation Engine. Rank unenrolled courses using exact course_id values. "
            'Return strict JSON: {"recommendations": [{"course_id": str, "reason": str, "match_score": int}]}.'
        )
        user_prompt = (
            f"Interests: {json.dumps(req.learner_interests)}\n"
            f"Enrolled IDs (exclude these): {json.dumps(req.enrolled_course_ids)}\n"
            f"Catalog: {json.dumps(req.catalog_courses[:15])}"
        )
        structured = await self._call_structured_json(sys_prompt, user_prompt)
        if structured is None:
            if self.settings.allow_fallback_provider:
                return await super().recommend_courses(req)
            self._raise_upstream_error()

        assert structured is not None
        data, t_in, t_out = structured
        recs = [
            RecommendationItemOut(
                course_id=str(item.get("course_id", "")),
                reason=str(item.get("reason", "Aligned with your learning profile.")),
                match_score=max(0, min(100, int(item.get("match_score", 80)))),
            )
            for item in data.get("recommendations", [])[:4]
            if item.get("course_id") and str(item.get("course_id")) not in req.enrolled_course_ids
        ]
        return RecommendationsResponse(
            recommendations=recs,
            tokens_input=t_in,
            tokens_output=t_out,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def analyze_skill_gap(self, req: SkillGapRequest) -> SkillGapResponse:
        role = sanitize_prompt_text(req.target_role, 120)
        sys_prompt = (
            "You are SkillSphere Career Coach. Return strict JSON: "
            '{"current_strengths": [str], "priority_gaps": [{"skill": str, "gap_level": "low"|"medium"|"high", '
            '"recommended_action": str}], "readiness_score_percent": int}.'
        )
        user_prompt = (
            f"Target role: {role}\nCompleted topics: {json.dumps(req.completed_topics)}\n"
            f"In progress topics: {json.dumps(req.in_progress_topics)}"
        )
        structured = await self._call_structured_json(sys_prompt, user_prompt)
        if structured is None:
            if self.settings.allow_fallback_provider:
                return await super().analyze_skill_gap(req)
            self._raise_upstream_error()

        assert structured is not None
        data, t_in, t_out = structured
        gaps = [
            SkillGapItemOut(
                skill=str(g.get("skill", role)),
                gap_level=g.get("gap_level", "medium")
                if g.get("gap_level") in {"low", "medium", "high"}
                else "medium",
                recommended_action=str(g.get("recommended_action", "")),
            )
            for g in data.get("priority_gaps", [])[:5]
        ]
        return SkillGapResponse(
            target_role=role,
            current_strengths=[str(s) for s in data.get("current_strengths", [])][:5],
            priority_gaps=gaps,
            readiness_score_percent=max(0, min(100, int(data.get("readiness_score_percent", 50)))),
            tokens_input=t_in,
            tokens_output=t_out,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def progress_insights(self, req: ProgressInsightsRequest) -> ProgressInsightsResponse:
        sys_prompt = (
            "You are SkillSphere Learning Analyst. Return strict JSON: "
            '{"summary": str, "strengths": [str], "recommended_actions": [str]}.'
        )
        user_prompt = (
            f"Active courses: {req.active_courses_count}, Completed: {req.completed_courses_count}, "
            f"Avg progress: {req.average_progress_percent}%, Quiz average: {req.assessment_average_percent}, "
            f"Recent topics: {json.dumps(req.recent_topics)}"
        )
        structured = await self._call_structured_json(sys_prompt, user_prompt)
        if structured is None:
            if self.settings.allow_fallback_provider:
                return await super().progress_insights(req)
            self._raise_upstream_error()

        assert structured is not None
        data, t_in, t_out = structured
        return ProgressInsightsResponse(
            summary=str(data.get("summary") or ""),
            strengths=[str(s) for s in data.get("strengths", [])][:4],
            recommended_actions=[str(a) for a in data.get("recommended_actions", [])][:4],
            tokens_input=t_in,
            tokens_output=t_out,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )


def get_ai_provider(settings: Settings) -> BaseAIProvider:
    if settings.has_configured_provider and settings.ai_provider.lower() in {
        "openai",
        "openai_compatible",
        "gemini",
    }:
        return OpenAICompatibleProvider(settings)
    if settings.allow_fallback_provider:
        return FallbackDeterministicProvider()
    raise HTTPException(
        status_code=503,
        detail={
            "code": "AI_PROVIDER_NOT_CONFIGURED",
            "message": (
                "No live AI provider is configured on the AI service. Configure AI_PROVIDER, AI_MODEL, "
                "and AI_API_KEY in .env (or set AI_ALLOW_DETERMINISTIC_FALLBACK=true for offline rule-based preview)."
            ),
        },
    )
