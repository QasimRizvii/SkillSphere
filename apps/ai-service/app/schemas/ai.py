from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


TopicDifficulty = Literal["beginner", "intermediate", "advanced"]


class AiUsageMeta(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    tokens_input: int = 0
    tokens_output: int = 0
    model_used: str = "deterministic-fallback"
    provider_used: str = "fallback"


class CourseContextInput(BaseModel):
    course_id: Optional[str] = None
    title: str = ""
    subtitle: str = ""
    description: str = ""
    level: Optional[str] = None
    learning_outcomes: list[str] = Field(default_factory=list)
    sections: list[dict] = Field(default_factory=list)
    chunks: list[dict] = Field(default_factory=list)


class CitationOut(BaseModel):
    source_title: str
    snippet: str


class TutorHistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1500)


class TutorChatRequest(BaseModel):
    message: str = Field(min_length=2, max_length=2000)
    lesson_title: Optional[str] = None
    course_context: Optional[CourseContextInput] = None
    history: list[TutorHistoryItem] = Field(default_factory=list, max_length=6)
    max_output_tokens: Optional[int] = Field(default=None, ge=64, le=4096)


class TutorChatResponse(AiUsageMeta):
    reply: str
    citations: list[CitationOut] = Field(default_factory=list)


class RoadmapRequest(BaseModel):
    goal: str = Field(min_length=5, max_length=300)
    target_role: str = Field(min_length=2, max_length=120)
    current_level: TopicDifficulty = "beginner"
    weekly_hours: int = Field(default=6, ge=1, le=60)
    available_courses: list[dict] = Field(default_factory=list)
    max_output_tokens: Optional[int] = Field(default=None, ge=64, le=4096)


class RoadmapMilestoneOut(BaseModel):
    step_number: int
    title: str
    description: str
    estimated_hours: int
    recommended_course_ids: list[str] = Field(default_factory=list)
    completed: bool = False


class StudyScheduleBlockOut(BaseModel):
    day_label: str
    focus_topic: str
    duration_minutes: int


class RoadmapResponse(AiUsageMeta):
    summary: str
    milestones: list[RoadmapMilestoneOut]
    study_schedule: list[StudyScheduleBlockOut]


class StudyPlanRequest(BaseModel):
    goal: str = Field(min_length=3, max_length=300)
    weekly_hours: int = Field(default=6, ge=1, le=60)
    active_courses: list[str] = Field(default_factory=list)


class StudyPlanResponse(AiUsageMeta):
    summary: str
    study_schedule: list[StudyScheduleBlockOut]


class QuizGenerateRequest(BaseModel):
    course_context: CourseContextInput
    lesson_title: str
    topic_focus: str = ""
    question_count: int = Field(default=5, ge=1, le=10)
    difficulty: TopicDifficulty = "intermediate"
    max_output_tokens: Optional[int] = Field(default=None, ge=64, le=4096)


class QuizDraftQuestionOut(BaseModel):
    prompt: str
    options: list[str]
    correct_option_index: int
    explanation: str


class QuizGenerateResponse(AiUsageMeta):
    title: str
    description: str
    passing_score_percent: int = 70
    questions: list[QuizDraftQuestionOut]


class AssessmentAssistRequest(BaseModel):
    mode: Literal["hint", "explain_mistake"]
    lesson_title: str
    question_prompt: str
    options: list[str] = Field(default_factory=list)
    selected_option_text: Optional[str] = None
    correct_option_text: Optional[str] = None
    explanation: Optional[str] = None


class AssessmentAssistResponse(AiUsageMeta):
    mode: Literal["hint", "explain_mistake"]
    guidance: str
    key_concepts: list[str]


class TopicExplainRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=200)
    difficulty: TopicDifficulty = "beginner"
    course_context: Optional[CourseContextInput] = None
    max_output_tokens: Optional[int] = Field(default=None, ge=64, le=4096)


class TopicExplainResponse(AiUsageMeta):
    topic: str
    difficulty: TopicDifficulty
    explanation: str
    key_takeaways: list[str]
    examples: list[str]
    next_steps: list[str]


class RecommendationsRequest(BaseModel):
    learner_interests: list[str] = Field(default_factory=list)
    enrolled_course_ids: list[str] = Field(default_factory=list)
    catalog_courses: list[dict] = Field(default_factory=list)


class RecommendationItemOut(BaseModel):
    course_id: str
    reason: str
    match_score: int


class RecommendationsResponse(AiUsageMeta):
    recommendations: list[RecommendationItemOut]


class SkillGapRequest(BaseModel):
    target_role: str = Field(min_length=2, max_length=120)
    completed_topics: list[str] = Field(default_factory=list)
    in_progress_topics: list[str] = Field(default_factory=list)


class SkillGapItemOut(BaseModel):
    skill: str
    gap_level: Literal["low", "medium", "high"]
    recommended_action: str


class SkillGapResponse(AiUsageMeta):
    target_role: str
    current_strengths: list[str]
    priority_gaps: list[SkillGapItemOut]
    readiness_score_percent: int


class ProgressInsightsRequest(BaseModel):
    active_courses_count: int = 0
    completed_courses_count: int = 0
    average_progress_percent: int = 0
    assessment_average_percent: Optional[int] = None
    recent_topics: list[str] = Field(default_factory=list)


class ProgressInsightsResponse(AiUsageMeta):
    summary: str
    strengths: list[str]
    recommended_actions: list[str]
