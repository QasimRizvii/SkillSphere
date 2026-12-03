from fastapi import APIRouter, Depends

from app.core.config import get_settings
from app.core.security import verify_internal_service_key
from app.providers import get_ai_provider
from app.schemas.ai import (
    AssessmentAssistRequest,
    AssessmentAssistResponse,
    ProgressInsightsRequest,
    ProgressInsightsResponse,
    QuizGenerateRequest,
    QuizGenerateResponse,
    RecommendationsRequest,
    RecommendationsResponse,
    RoadmapRequest,
    RoadmapResponse,
    SkillGapRequest,
    SkillGapResponse,
    StudyPlanRequest,
    StudyPlanResponse,
    TopicExplainRequest,
    TopicExplainResponse,
    TutorChatRequest,
    TutorChatResponse,
)

router = APIRouter(
    prefix="/internal/v1",
    tags=["ai-internal"],
    dependencies=[Depends(verify_internal_service_key)],
)


@router.post("/tutor/chat", response_model=TutorChatResponse)
async def tutor_chat(payload: TutorChatRequest) -> TutorChatResponse:
    provider = get_ai_provider(get_settings())
    return await provider.tutor_chat(payload)


@router.post("/roadmaps/generate", response_model=RoadmapResponse)
async def generate_roadmap(payload: RoadmapRequest) -> RoadmapResponse:
    provider = get_ai_provider(get_settings())
    return await provider.generate_roadmap(payload)


@router.post("/study-plans/generate", response_model=StudyPlanResponse)
async def generate_study_plan(payload: StudyPlanRequest) -> StudyPlanResponse:
    provider = get_ai_provider(get_settings())
    return await provider.generate_study_plan(payload)


@router.post("/quizzes/generate", response_model=QuizGenerateResponse)
async def generate_quiz(payload: QuizGenerateRequest) -> QuizGenerateResponse:
    provider = get_ai_provider(get_settings())
    return await provider.generate_quiz(payload)


@router.post("/assessments/assist", response_model=AssessmentAssistResponse)
async def assessment_assist(payload: AssessmentAssistRequest) -> AssessmentAssistResponse:
    provider = get_ai_provider(get_settings())
    return await provider.assessment_assist(payload)


@router.post("/topics/explain", response_model=TopicExplainResponse)
async def explain_topic(payload: TopicExplainRequest) -> TopicExplainResponse:
    provider = get_ai_provider(get_settings())
    return await provider.explain_topic(payload)


@router.post("/recommendations", response_model=RecommendationsResponse)
async def recommend_courses(payload: RecommendationsRequest) -> RecommendationsResponse:
    provider = get_ai_provider(get_settings())
    return await provider.recommend_courses(payload)


@router.post("/analytics/skill-gap", response_model=SkillGapResponse)
async def analyze_skill_gap(payload: SkillGapRequest) -> SkillGapResponse:
    provider = get_ai_provider(get_settings())
    return await provider.analyze_skill_gap(payload)


@router.post("/analytics/progress-insights", response_model=ProgressInsightsResponse)
async def progress_insights(payload: ProgressInsightsRequest) -> ProgressInsightsResponse:
    provider = get_ai_provider(get_settings())
    return await provider.progress_insights(payload)

