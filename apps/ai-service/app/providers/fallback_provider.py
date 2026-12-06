import re
from app.core.security import sanitize_prompt_text
from app.prompts.templates import build_delimited_tutor_prompt
from app.providers.base import BaseAIProvider, estimate_tokens
from app.retrieval.course_retriever import CourseContextRetriever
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
)


class FallbackDeterministicProvider(BaseAIProvider):
    """Deterministic, RAG-grounded fallback provider for local dev, CI, and offline resilience."""

    provider_name = "deterministic-fallback"
    model_name = "skillsphere-rule-engine-v1"

    def __init__(self) -> None:
        self.retriever = CourseContextRetriever()

    async def tutor_chat(self, req: TutorChatRequest) -> TutorChatResponse:
        clean_query = sanitize_prompt_text(req.message)
        citations = self.retriever.retrieve(clean_query, req.course_context, top_k=3)
        _sys, user_prompt = build_delimited_tutor_prompt(
            clean_query,
            [f"{c.source_title}: {c.snippet}" for c in citations],
            req.lesson_title,
        )

        if citations:
            context_summary = "; ".join(f"[{c.source_title}] {c.snippet}" for c in citations[:2])
            reply = (
                f"Based on your enrolled material ({req.lesson_title or citations[0].source_title}): "
                f"for '{clean_query}', focus on these grounded concepts: {context_summary}. "
                "Break the implementation into small testable steps and verify edge cases."
            )
        else:
            reply = (
                f"Here is a structured explanation for '{clean_query}': "
                "Start from the core mental model, trace a concrete input/output example, "
                "and test boundary conditions to solidify mastery."
            )

        return TutorChatResponse(
            reply=reply,
            citations=citations,
            tokens_input=estimate_tokens(user_prompt),
            tokens_output=estimate_tokens(reply),
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def generate_roadmap(self, req: RoadmapRequest) -> RoadmapResponse:
        goal = sanitize_prompt_text(req.goal, 300)
        role = sanitize_prompt_text(req.target_role, 120)
        goal_tokens = set(re.findall(r"[a-zA-Z0-9]{2,}", f"{goal} {role}".lower()))
        scored_courses: list[tuple[int, str]] = []
        for c in req.available_courses:
            cid = str(c.get("course_id") or c.get("id") or "")
            if not cid:
                continue
            haystack = (
                f"{c.get('title', '')} {c.get('subtitle', '')} {' '.join(c.get('tags', []))}"
            ).lower()
            hits = sum(1 for tok in goal_tokens if tok in haystack)
            scored_courses.append((hits, cid))
        scored_courses.sort(key=lambda pair: pair[0], reverse=True)
        course_ids = [cid for _score, cid in scored_courses][:3]

        milestones = [
            RoadmapMilestoneOut(
                step_number=1,
                title=f"{role}: Core Foundations",
                description=f"Establish {req.current_level}-friendly fundamentals aligned to: {goal}.",
                estimated_hours=max(4, req.weekly_hours),
                recommended_course_ids=course_ids[:1],
            ),
            RoadmapMilestoneOut(
                step_number=2,
                title="Applied Architecture & Guided Practice",
                description=f"Build hands-on modules applying {role} design and testing patterns.",
                estimated_hours=max(6, req.weekly_hours * 2),
                recommended_course_ids=course_ids[1:2] or course_ids[:1],
            ),
            RoadmapMilestoneOut(
                step_number=3,
                title="Assessment Verification & Capstone Polish",
                description="Complete quizzes, review skill gaps, and earn verifiable credentials.",
                estimated_hours=max(4, req.weekly_hours),
                recommended_course_ids=[],
            ),
        ]

        per_session = max(30, min(90, (req.weekly_hours * 60) // 3))
        schedule = [
            StudyScheduleBlockOut(
                day_label="Mon & Wed",
                focus_topic=milestones[0].title,
                duration_minutes=per_session,
            ),
            StudyScheduleBlockOut(
                day_label="Fri",
                focus_topic=milestones[1].title,
                duration_minutes=per_session,
            ),
            StudyScheduleBlockOut(
                day_label="Sun",
                focus_topic="Weekly Review & Practice Quiz",
                duration_minutes=per_session,
            ),
        ]

        summary = f"Personalized {req.current_level} roadmap for {role} at {req.weekly_hours} hrs/week."
        return RoadmapResponse(
            summary=summary,
            milestones=milestones,
            study_schedule=schedule,
            tokens_input=estimate_tokens(f"{goal} {role}"),
            tokens_output=estimate_tokens(summary) + 180,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def generate_study_plan(self, req: StudyPlanRequest) -> StudyPlanResponse:
        goal = sanitize_prompt_text(req.goal, 300)
        mins = max(30, (req.weekly_hours * 60) // 3)
        focus = req.active_courses[0] if req.active_courses else goal
        schedule = [
            StudyScheduleBlockOut(day_label="Tuesday", focus_topic=f"Concept Study: {focus}", duration_minutes=mins),
            StudyScheduleBlockOut(day_label="Thursday", focus_topic="Hands-On Lab Exercise", duration_minutes=mins),
            StudyScheduleBlockOut(day_label="Saturday", focus_topic="Recap & Self-Assessment", duration_minutes=mins),
        ]
        summary = f"Weekly {req.weekly_hours}-hour cadence targeting {goal}."
        return StudyPlanResponse(
            summary=summary,
            study_schedule=schedule,
            tokens_input=estimate_tokens(goal),
            tokens_output=estimate_tokens(summary) + 90,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def generate_quiz(self, req: QuizGenerateRequest) -> QuizGenerateResponse:
        focus = sanitize_prompt_text(req.topic_focus or req.lesson_title, 180)
        course_title = sanitize_prompt_text(req.course_context.title or "Course", 120)
        citations = self.retriever.retrieve(focus, req.course_context, top_k=2)
        context_note = citations[0].snippet if citations else f"{course_title} ({req.lesson_title})"

        questions: list[QuizDraftQuestionOut] = []
        for idx in range(req.question_count):
            num = idx + 1
            questions.append(
                QuizDraftQuestionOut(
                    prompt=f"[{req.difficulty.title()} #{num}] Which practice best applies {focus} in {course_title}?",
                    options=[
                        f"Validate contracts and follow core {focus} principles",
                        "Skip structural checks and rely on assumptions",
                        "Hardcode mutable state without verification",
                    ],
                    correct_option_index=0,
                    explanation=f"Grounded in {req.lesson_title}: {context_note[:140]}",
                )
            )

        return QuizGenerateResponse(
            title=f"{req.lesson_title} — AI Draft Quiz",
            description=f"{req.difficulty.title()}-level check generated from {course_title}.",
            passing_score_percent=70,
            questions=questions,
            tokens_input=estimate_tokens(f"{course_title} {focus} {context_note}"),
            tokens_output=len(questions) * 55,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def assessment_assist(self, req: AssessmentAssistRequest) -> AssessmentAssistResponse:
        prompt_clean = sanitize_prompt_text(req.question_prompt, 400)
        if req.mode == "hint":
            # Never leak correct answer before submission
            guidance = (
                f"Hint for '{prompt_clean}': Review the core principle covered in '{req.lesson_title}' "
                "and eliminate options that violate boundary or validation guarantees."
            )
            concepts = [req.lesson_title, "First-principles elimination"]
        else:
            explanation_note = req.explanation or "Compare each choice against the lesson's canonical rule."
            guidance = (
                f"Mistake breakdown for '{prompt_clean}': You selected '{req.selected_option_text or 'an option'}'. "
                f"The accurate concept is '{req.correct_option_text or 'covered in the lesson'}'. {explanation_note}"
            )
            concepts = [req.lesson_title, req.correct_option_text or "Core Concept"]

        return AssessmentAssistResponse(
            mode=req.mode,
            guidance=guidance,
            key_concepts=concepts,
            tokens_input=estimate_tokens(prompt_clean),
            tokens_output=estimate_tokens(guidance),
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def explain_topic(self, req: TopicExplainRequest) -> TopicExplainResponse:
        topic = sanitize_prompt_text(req.topic, 200)
        citations = self.retriever.retrieve(topic, req.course_context, top_k=2)

        depth_map = {
            "beginner": f"{topic} in plain language: think of it as a structured building block that keeps software predictable.",
            "intermediate": f"{topic} at an engineering level: balances clear contracts, state invariants, and modular boundaries.",
            "advanced": f"{topic} in production systems: optimizes latency, failure isolation, and strict security guarantees under load.",
        }
        explanation = depth_map[req.difficulty]
        if citations:
            explanation += f" Grounded reference: {citations[0].snippet}"

        return TopicExplainResponse(
            topic=topic,
            difficulty=req.difficulty,
            explanation=explanation,
            key_takeaways=[
                f"Core purpose of {topic}",
                f"Common {req.difficulty}-level pitfalls to avoid",
                "How to verify behavior with targeted tests",
            ],
            examples=[f"Practical {req.difficulty} scenario applying {topic} cleanly."],
            next_steps=[
                f"Practice {topic} in a mini-module",
                "Complete a knowledge check quiz to validate retention",
            ],
            tokens_input=estimate_tokens(topic),
            tokens_output=estimate_tokens(explanation) + 60,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def recommend_courses(self, req: RecommendationsRequest) -> RecommendationsResponse:
        interests: set[str] = set()
        for raw in req.learner_interests:
            for tok in re.findall(r"[a-zA-Z0-9]{2,}", raw.lower()):
                interests.add(tok)
        enrolled = set(req.enrolled_course_ids)
        ranked: list[RecommendationItemOut] = []

        for course in req.catalog_courses:
            cid = str(course.get("course_id") or course.get("id") or "")
            if not cid or cid in enrolled:
                continue
            text = f"{course.get('title', '')} {course.get('subtitle', '')} {' '.join(course.get('tags', []))}".lower()
            hits = sum(1 for kw in interests if kw and kw in text)
            score = min(98, 72 + hits * 8)
            reason = (
                "Matches your active learning profile and topic interests."
                if hits > 0
                else "Recommended next step from SkillSphere published catalog."
            )
            ranked.append(RecommendationItemOut(course_id=cid, reason=reason, match_score=score))

        ranked.sort(key=lambda item: item.match_score, reverse=True)
        top = ranked[:4]
        return RecommendationsResponse(
            recommendations=top,
            tokens_input=max(10, len(req.catalog_courses) * 15),
            tokens_output=max(15, len(top) * 20),
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def analyze_skill_gap(self, req: SkillGapRequest) -> SkillGapResponse:
        role = sanitize_prompt_text(req.target_role, 120)
        strengths = req.completed_topics[:5] if req.completed_topics else ["Foundational Problem Solving"]
        base_score = min(95, 35 + len(req.completed_topics) * 15 + len(req.in_progress_topics) * 8)

        gaps = [
            SkillGapItemOut(
                skill=f"{role} System Design & Scalability",
                gap_level="medium" if len(req.completed_topics) >= 2 else "high",
                recommended_action="Complete an architecture-focused intermediate course and pass its quizzes.",
            ),
            SkillGapItemOut(
                skill="Automated Testing & Observability",
                gap_level="low" if len(req.in_progress_topics) >= 1 else "medium",
                recommended_action="Apply integration tests and structured error assertions in practice projects.",
            ),
        ]
        return SkillGapResponse(
            target_role=role,
            current_strengths=strengths,
            priority_gaps=gaps,
            readiness_score_percent=base_score,
            tokens_input=estimate_tokens(role) + 25,
            tokens_output=110,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )

    async def progress_insights(self, req: ProgressInsightsRequest) -> ProgressInsightsResponse:
        summary = (
            f"You have {req.active_courses_count} active course(s) and "
            f"{req.completed_courses_count} completed course(s) with {req.average_progress_percent}% average progress."
        )
        if req.assessment_average_percent is not None:
            summary += f" Your average quiz score is {req.assessment_average_percent}%."

        strengths = (
            [f"Consistent progress on {', '.join(req.recent_topics[:2])}"]
            if req.recent_topics
            else ["Active platform engagement"]
        )
        actions = [
            "Finish the next uncompleted lesson in your top in-progress course.",
            "Review missed quiz explanations to boost long-term mastery.",
        ]
        return ProgressInsightsResponse(
            summary=summary,
            strengths=strengths,
            recommended_actions=actions,
            tokens_input=35,
            tokens_output=estimate_tokens(summary) + 40,
            model_used=self.model_name,
            provider_used=self.provider_name,
        )
