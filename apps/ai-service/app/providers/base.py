from abc import ABC, abstractmethod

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


def estimate_tokens(text: str) -> int:
    """Rough 4-chars-per-token budget estimator."""
    return max(1, (len(text) + 3) // 4)


class BaseAIProvider(ABC):
    provider_name: str
    model_name: str

    @abstractmethod
    async def tutor_chat(self, req: TutorChatRequest) -> TutorChatResponse: ...

    @abstractmethod
    async def generate_roadmap(self, req: RoadmapRequest) -> RoadmapResponse: ...

    @abstractmethod
    async def generate_study_plan(self, req: StudyPlanRequest) -> StudyPlanResponse: ...

    @abstractmethod
    async def generate_quiz(self, req: QuizGenerateRequest) -> QuizGenerateResponse: ...

    @abstractmethod
    async def assessment_assist(self, req: AssessmentAssistRequest) -> AssessmentAssistResponse: ...

    @abstractmethod
    async def explain_topic(self, req: TopicExplainRequest) -> TopicExplainResponse: ...

    @abstractmethod
    async def recommend_courses(self, req: RecommendationsRequest) -> RecommendationsResponse: ...

    @abstractmethod
    async def analyze_skill_gap(self, req: SkillGapRequest) -> SkillGapResponse: ...

    @abstractmethod
    async def progress_insights(self, req: ProgressInsightsRequest) -> ProgressInsightsResponse: ...

