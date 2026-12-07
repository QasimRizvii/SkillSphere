import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import type {
  AiInsightsPayloadDto,
  AiQuotaSummaryDto,
  AiTutorMessageDto,
  CourseRecommendationDto,
  EnrollmentDto,
  LearningPlanDto,
  TopicDifficulty,
  TopicExplanationDto,
} from "@skillsphere/shared-types";
import {
  AlertCircle,
  Bot,
  Compass,
  Lightbulb,
  Map as MapIcon,
  Send,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { LoadingState } from "@/components/common/StateFeedback";
import { ApiClientError } from "@/services/apiClient";
import {
  explainTopic,
  generateLearningRoadmap,
  getAiQuota,
  getCourseRecommendations,
  getLearningInsights,
  listMyLearningRoadmaps,
  sendTutorMessage,
} from "@/services/aiService";
import { listMyEnrollments } from "@/services/learningService";
import { useAuthStore } from "@/store/authStore";

type AiHubTab = "tutor" | "roadmap" | "explainer" | "insights" | "recommendations";

const TAB_ITEMS: Array<{ id: AiHubTab; label: string; icon: typeof Bot }> = [
  { id: "tutor", label: "AI Tutor", icon: Bot },
  { id: "roadmap", label: "Learning Roadmap", icon: MapIcon },
  { id: "explainer", label: "Topic Explainer", icon: Lightbulb },
  { id: "insights", label: "Skill Gap & Insights", icon: TrendingUp },
  { id: "recommendations", label: "Recommendations", icon: Compass },
];

const DIFFICULTIES: Array<{ id: TopicDifficulty; label: string }> = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

export function AiHubPage() {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const userId = user?.id ?? "guest";
  const isAuthenticated = Boolean(user && accessToken);
  const tutorStorageKey = `skillsphere.ai_tutor.${userId}`;
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState<AiHubTab>("tutor");
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [quota, setQuota] = useState<AiQuotaSummaryDto | null>(null);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrollmentDto[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  // Tutor state (persisted per authenticated user in sessionStorage)
  const [tutorInput, setTutorInput] = useState("");
  const [tutorHistory, setTutorHistory] = useState<AiTutorMessageDto[]>([]);
  const [tutorBusy, setTutorBusy] = useState(false);

  // Roadmap state
  const [goal, setGoal] = useState("Build full-stack web apps with TypeScript and AI");
  const [targetRole, setTargetRole] = useState("Full-Stack Engineer");
  const [currentLevel, setCurrentLevel] = useState<TopicDifficulty>("beginner");
  const [weeklyHours, setWeeklyHours] = useState("6");
  const [plans, setPlans] = useState<LearningPlanDto[]>([]);
  const [roadmapBusy, setRoadmapBusy] = useState(false);

  // Explainer state
  const [topicInput, setTopicInput] = useState("");
  const [topicDifficulty, setTopicDifficulty] = useState<TopicDifficulty>("beginner");
  const [explanation, setExplanation] = useState<TopicExplanationDto | null>(null);
  const [explainerBusy, setExplainerBusy] = useState(false);

  // Insights state
  const [insightsRole, setInsightsRole] = useState("Full-Stack Engineer");
  const [insights, setInsights] = useState<AiInsightsPayloadDto | null>(null);
  const [insightsFailed, setInsightsFailed] = useState(false);
  const [insightsBusy, setInsightsBusy] = useState(false);

  // Recommendations state
  const [recommendations, setRecommendations] = useState<CourseRecommendationDto[]>([]);
  const [recommendationsLoaded, setRecommendationsLoaded] = useState(false);
  const [recommendationsFailed, setRecommendationsFailed] = useState(false);
  const [recommendationsBusy, setRecommendationsBusy] = useState(false);

  const refreshQuota = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const q = await getAiQuota();
      setQuota(q);
    } catch {
      // Non-fatal in background refresh
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (typeof window === "undefined" || !isAuthenticated) return;
    try {
      const raw = window.sessionStorage.getItem(tutorStorageKey);
      const parsed = raw ? (JSON.parse(raw) as AiTutorMessageDto[]) : [];
      setTutorHistory(Array.isArray(parsed) ? parsed.slice(-20) : []);
    } catch {
      setTutorHistory([]);
    }
  }, [tutorStorageKey, isAuthenticated]);

  useEffect(() => {
    if (typeof window === "undefined" || !isAuthenticated) return;
    try {
      window.sessionStorage.setItem(tutorStorageKey, JSON.stringify(tutorHistory.slice(-20)));
    } catch {
      // Non-fatal if sessionStorage unavailable
    }
  }, [tutorHistory, tutorStorageKey, isAuthenticated]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [tutorHistory, tutorBusy]);

  useEffect(() => {
    if (!isAuthenticated) {
      setQuota(null);
      setPlans([]);
      setEnrolledCourses([]);
      setWorkspaceLoading(false);
      return;
    }

    let active = true;
    setWorkspaceLoading(true);
    setError(null);
    Promise.all([getAiQuota(), listMyLearningRoadmaps()])
      .then(([q, savedPlans]) => {
        if (!active) return;
        setQuota(q);
        setPlans(savedPlans);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiClientError ? err.message : "Could not load AI workspace status.",
        );
      })
      .finally(() => {
        if (active) setWorkspaceLoading(false);
      });

    listMyEnrollments()
      .then((list) => {
        if (active) setEnrolledCourses(list.filter((e) => e.status !== "revoked"));
      })
      .catch(() => {
        // Optional course context lookup
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleTutorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = tutorInput.trim();
    if (!trimmed || tutorBusy) return;

    setError(null);
    setTutorBusy(true);
    const previousHistory = tutorHistory;
    const userMsg: AiTutorMessageDto = {
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setTutorHistory([...previousHistory, userMsg]);
    setTutorInput("");

    try {
      const res = await sendTutorMessage({
        message: trimmed,
        courseId: selectedCourseId || null,
        lessonId: null,
        history: previousHistory.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      });
      setTutorHistory((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.reply,
          citations: res.citations,
          createdAt: new Date().toISOString(),
        },
      ]);
      setQuota(res.quota);
    } catch (err) {
      setTutorHistory(previousHistory);
      setTutorInput(trimmed);
      setError(err instanceof ApiClientError ? err.message : "AI Tutor could not respond.");
    } finally {
      setTutorBusy(false);
    }
  };

  const handleGenerateRoadmap = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setRoadmapBusy(true);
    try {
      const created = await generateLearningRoadmap({
        goal: goal.trim(),
        targetRole: targetRole.trim(),
        currentLevel,
        weeklyHours: Number(weeklyHours) || 6,
      });
      setPlans((prev) => [created, ...prev]);
      await refreshQuota();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Unable to generate learning roadmap.",
      );
    } finally {
      setRoadmapBusy(false);
    }
  };

  const runExplainTopic = async (topicValue: string, diffValue: TopicDifficulty) => {
    const clean = topicValue.trim();
    if (!clean) return;
    setError(null);
    setExplainerBusy(true);
    try {
      const result = await explainTopic({
        topic: clean,
        difficulty: diffValue,
        contextCourseId: selectedCourseId || null,
      });
      setExplanation(result);
      await refreshQuota();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Unable to explain topic.");
    } finally {
      setExplainerBusy(false);
    }
  };

  const handleExplainSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await runExplainTopic(topicInput, topicDifficulty);
  };

  const handleLoadInsights = async () => {
    setError(null);
    setInsightsFailed(false);
    setInsightsBusy(true);
    try {
      const data = await getLearningInsights(insightsRole.trim() || "Full-Stack Engineer");
      setInsights(data);
      await refreshQuota();
    } catch (err) {
      setInsightsFailed(true);
      setError(err instanceof ApiClientError ? err.message : "Unable to load insights.");
    } finally {
      setInsightsBusy(false);
    }
  };

  const handleLoadRecommendations = async () => {
    setError(null);
    setRecommendationsFailed(false);
    setRecommendationsBusy(true);
    try {
      const data = await getCourseRecommendations();
      setRecommendations(data.recommendations);
      setRecommendationsLoaded(true);
      await refreshQuota();
    } catch (err) {
      setRecommendationsFailed(true);
      setError(
        err instanceof ApiClientError ? err.message : "Unable to load course recommendations.",
      );
    } finally {
      setRecommendationsBusy(false);
    }
  };

  const usagePercent =
    quota && quota.dailyRequestLimit > 0
      ? Math.min(100, Math.round((quota.dailyRequestsUsed / quota.dailyRequestLimit) * 100))
      : 0;

  if (!isInitialized) {
    return <LoadingState title="Initializing AI Learning Hub..." />;
  }

  if (!isAuthenticated) {
    return (
      <>
        <PageMeta
          title="AI Learning Hub"
          description="Explore SkillSphere's AI Study Tutor, Roadmap Generator, Topic Explainer, Skill-Gap Insights, and Smart Course Recommendations."
        />
        <section className="border-b border-border-subtle bg-surface-card py-12 sm:py-16">
          <Container>
            <div className="max-w-3xl">
              <SectionHeading
                as="h1"
                eyebrow="SkillSphere AI Workspace"
                eyebrowTone="violet"
                title="Meet Your Personal AI Study Companion"
                description="Grounded in real course lessons—never disconnected answers. Sign in as a student or educator to chat with the AI Tutor, generate roadmaps, analyze skill gaps, and get tailored course picks."
              />
              <div className="mt-6 flex flex-wrap gap-3">
                <LinkButton to="/register" variant="primary">
                  Create Free Account
                </LinkButton>
                <LinkButton to="/login" state={{ from: location }} variant="outline">
                  Sign In to Open AI Hub
                </LinkButton>
                <LinkButton to="/courses" variant="ghost">
                  Explore Courses First
                </LinkButton>
              </div>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {TAB_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.id} className="p-5">
                    <CardContent className="space-y-2 p-0">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h2 className="text-base font-bold text-text-main">{item.label}</h2>
                      <p className="text-xs leading-relaxed text-text-secondary">
                        {item.id === "tutor"
                          ? "Multi-turn tutoring grounded in your enrolled curriculum with cited lesson sources."
                          : item.id === "roadmap"
                            ? "Build weekly study schedules aligned to your target career role and available hours."
                            : item.id === "explainer"
                              ? "Break down complex concepts at Beginner, Intermediate, or Advanced depth."
                              : item.id === "insights"
                                ? "Track readiness score, skill gaps, and quiz mastery across active enrollments."
                                : "Discover next published courses tailored to your progress and goals."}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </Container>
        </section>
      </>
    );
  }

  return (
    <>
      <PageMeta
        title="AI Learning Hub"
        description="Personalized AI tutor, structured study roadmaps, adaptive topic explanations, skill-gap insights, and course recommendations."
      />

      <section className="border-b border-border-subtle bg-surface-card py-10">
        <Container>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <SectionHeading
              as="h1"
              eyebrow="SkillSphere Engine"
              eyebrowTone="violet"
              title="AI Learning Hub"
              description="Grounded study assistance, adaptive concept breakdowns, personalized roadmaps, and skill-gap guidance."
            />

            {quota ? (
              <Card className="w-full max-w-sm border-brand-primary/20 bg-surface-bg">
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-main">
                      <Sparkles className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                      Daily AI Quota
                    </span>
                    <Badge tone={quota.tier === "pro" ? "teal" : "violet"}>
                      {quota.tier.toUpperCase()} TIER
                    </Badge>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-brand-primary transition-all"
                      style={{ width: `${usagePercent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-text-secondary">
                    <span>
                      {quota.dailyRequestsUsed} / {quota.dailyRequestLimit} requests today
                    </span>
                    <span>{quota.dailyRequestsRemaining} left</span>
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>

          <div
            role="tablist"
            aria-label="AI Learning Hub tools"
            className="mt-6 flex flex-wrap gap-2"
          >
            {TAB_ITEMS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setError(null);
                    setActiveTab(tab.id);
                    if (tab.id === "insights" && !insights && !insightsBusy) {
                      void handleLoadInsights();
                    }
                    if (
                      tab.id === "recommendations" &&
                      !recommendationsLoaded &&
                      !recommendationsBusy
                    ) {
                      void handleLoadRecommendations();
                    }
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                    isSelected
                      ? "border-brand-primary bg-brand-primary text-white shadow-sm"
                      : "border-border-subtle bg-surface-card text-text-secondary hover:bg-surface-bg hover:text-text-main"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </Container>
      </section>

      <section className="py-8 sm:py-10">
        <Container className="space-y-6">
          {workspaceLoading ? <LoadingState title="Loading your AI tools and quota..." /> : null}

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">AI Request Issue</p>
                <p>{error}</p>
              </div>
            </div>
          ) : null}

          {activeTab === "tutor" ? (
            <Card>
              <CardContent className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-text-main">Interactive AI Tutor</h2>
                    <p className="text-xs text-text-secondary">
                      Ask conceptual, debugging, or study-strategy questions, optionally grounded in
                      one of your enrolled courses.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {enrolledCourses.length > 0 ? (
                      <div className="w-full sm:w-56">
                        <Select
                          label="Course context"
                          value={selectedCourseId}
                          onChange={(e) => setSelectedCourseId(e.target.value)}
                        >
                          <option value="">General curriculum</option>
                          {enrolledCourses.map((enr) => (
                            <option key={enr.courseId} value={enr.courseId}>
                              {enr.courseTitle ?? enr.courseId}
                            </option>
                          ))}
                        </Select>
                      </div>
                    ) : null}
                    {tutorHistory.length > 0 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setTutorHistory([])}
                      >
                        Clear Chat
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div
                  ref={chatScrollRef}
                  className="max-h-96 space-y-3 overflow-y-auto rounded-2xl border border-border-subtle bg-surface-bg p-4"
                >
                  {tutorHistory.length === 0 ? (
                    <p className="text-sm text-text-secondary">
                      Start a conversation below—try asking about closures, REST validation, or SQL
                      indexing.
                    </p>
                  ) : (
                    tutorHistory.map((msg, idx) => (
                      <div
                        key={`${msg.createdAt}-${idx}`}
                        className={`rounded-xl p-3.5 text-sm ${
                          msg.role === "user"
                            ? "ml-auto max-w-2xl bg-brand-primary text-white"
                            : "mr-auto max-w-2xl border border-border-subtle bg-surface-card text-text-main"
                        }`}
                      >
                        <p className="whitespace-pre-line">{msg.content}</p>
                        {msg.citations && msg.citations.length > 0 ? (
                          <div className="mt-2 space-y-1.5 border-t border-border-subtle pt-2 text-xs text-text-secondary">
                            {msg.citations.map((c, cIdx) => (
                              <div key={`${c.sourceTitle}-${cIdx}`}>
                                <p>
                                  <strong>Source:</strong> {c.sourceTitle}
                                </p>
                                {c.snippet ? (
                                  <p className="mt-0.5 text-[11px] opacity-90">{c.snippet}</p>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleTutorSubmit} className="flex flex-col gap-3 sm:flex-row">
                  <div className="flex-1">
                    <Input
                      label="Ask AI Tutor"
                      placeholder="Ask a question about programming, concepts, or architecture..."
                      value={tutorInput}
                      onChange={(e) => setTutorInput(e.target.value)}
                    />
                  </div>
                  <Button type="submit" variant="primary" disabled={tutorBusy}>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {tutorBusy ? "Thinking..." : "Send"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "roadmap" ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardContent className="space-y-4">
                  <h2 className="text-lg font-bold text-text-main">Generate Study Roadmap</h2>
                  <form onSubmit={handleGenerateRoadmap} className="space-y-3">
                    <Input
                      label="Learning Goal"
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      required
                    />
                    <Input
                      label="Target Role"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      required
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block text-xs font-semibold text-text-main">
                        Current Level
                        <select
                          value={currentLevel}
                          onChange={(e) => setCurrentLevel(e.target.value as TopicDifficulty)}
                          className="mt-1.5 w-full rounded-xl border border-border-subtle bg-surface-card px-3 py-2 text-sm text-text-main"
                        >
                          <option value="beginner">Beginner</option>
                          <option value="intermediate">Intermediate</option>
                          <option value="advanced">Advanced</option>
                        </select>
                      </label>
                      <Input
                        label="Weekly Hours"
                        type="number"
                        min={1}
                        max={60}
                        value={weeklyHours}
                        onChange={(e) => setWeeklyHours(e.target.value)}
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full"
                      disabled={roadmapBusy}
                    >
                      {roadmapBusy ? "Building Plan..." : "Generate Personalized Roadmap"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="space-y-4 lg:col-span-7">
                {plans.length === 0 ? (
                  <Card>
                    <CardContent className="text-sm text-text-secondary">
                      No saved learning plans yet. Generate your first personalized roadmap on the
                      left.
                    </CardContent>
                  </Card>
                ) : (
                  plans.map((plan) => (
                    <Card key={plan.id}>
                      <CardContent className="space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <Badge tone="violet">{plan.currentLevel}</Badge>
                            <h3 className="mt-2 text-base font-bold text-text-main">
                              {plan.targetRole} Plan
                            </h3>
                            <p className="text-xs text-text-secondary">{plan.summary}</p>
                          </div>
                          <span className="text-xs font-semibold text-brand-primary">
                            {plan.weeklyHours} hrs/week
                          </span>
                        </div>

                        <div className="space-y-2">
                          {plan.milestones.map((m) => (
                            <div
                              key={m.stepNumber}
                              className="rounded-xl border border-border-subtle bg-surface-bg p-3"
                            >
                              <div className="flex items-center justify-between text-sm font-semibold text-text-main">
                                <span>
                                  Step {m.stepNumber}: {m.title}
                                </span>
                                <span className="text-xs text-text-secondary">
                                  ~{m.estimatedHours}h
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-text-secondary">{m.description}</p>
                            </div>
                          ))}
                        </div>

                        {plan.studySchedule.length > 0 ? (
                          <div className="border-t border-border-subtle pt-3">
                            <p className="mb-2 text-xs font-bold text-text-main">
                              Weekly Study Schedule
                            </p>
                            <div className="grid gap-2 sm:grid-cols-3">
                              {plan.studySchedule.map((block, bIdx) => (
                                <div
                                  key={`${block.dayLabel}-${bIdx}`}
                                  className="rounded-lg border border-border-subtle bg-surface-card p-2.5 text-xs"
                                >
                                  <p className="font-bold text-brand-primary">{block.dayLabel}</p>
                                  <p className="mt-0.5 text-text-main">{block.focusTopic}</p>
                                  <p className="mt-0.5 text-text-secondary">
                                    {block.durationMinutes} min
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </div>
          ) : null}

          {activeTab === "explainer" ? (
            <Card>
              <CardContent className="space-y-5">
                <form onSubmit={handleExplainSubmit} className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <Input
                        label="Concept or Topic"
                        placeholder="e.g., JWT Refresh Token Rotation, RAG Chunking, React Effects"
                        value={topicInput}
                        onChange={(e) => setTopicInput(e.target.value)}
                      />
                    </div>
                    <Button type="submit" variant="primary" disabled={explainerBusy}>
                      {explainerBusy ? "Explaining..." : "Explain Topic"}
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-text-secondary">
                      Explanation Depth:
                    </span>
                    {DIFFICULTIES.map((diff) => (
                      <button
                        key={diff.id}
                        type="button"
                        onClick={() => {
                          setTopicDifficulty(diff.id);
                          if (topicInput.trim()) {
                            void runExplainTopic(topicInput, diff.id);
                          }
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          topicDifficulty === diff.id
                            ? "border-brand-primary bg-brand-primary/10 text-brand-primary"
                            : "border-border-subtle bg-surface-bg text-text-secondary hover:text-text-main"
                        }`}
                      >
                        {diff.label}
                      </button>
                    ))}
                  </div>
                </form>

                {explanation ? (
                  <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface-bg p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-text-main">
                        {explanation.topic} ({explanation.difficulty})
                      </h3>
                      <div className="flex gap-2">
                        {explanation.cached ? <Badge tone="teal">Cached Hit</Badge> : null}
                        <Badge tone="neutral">{explanation.model}</Badge>
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-text-main">
                      {explanation.explanation}
                    </p>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <p className="text-xs font-bold text-text-main">Key Takeaways</p>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-text-secondary">
                          {explanation.keyTakeaways.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-text-main">Examples & Next Steps</p>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-text-secondary">
                          {explanation.examples.map((item, idx) => (
                            <li key={`ex-${idx}`}>{item}</li>
                          ))}
                          {explanation.nextSteps.map((item, idx) => (
                            <li key={`ns-${idx}`}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "insights" ? (
            <div className="space-y-6">
              <Card>
                <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <Input
                      label="Target Career Role"
                      value={insightsRole}
                      onChange={(e) => setInsightsRole(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={insightsBusy}
                    onClick={() => void handleLoadInsights()}
                  >
                    {insightsBusy ? "Analyzing..." : "Refresh Insights"}
                  </Button>
                </CardContent>
              </Card>

              {insightsBusy ? (
                <LoadingState title="Analyzing your progress and skill gaps..." />
              ) : insightsFailed ? (
                <Card>
                  <CardContent className="space-y-2 text-sm text-text-secondary">
                    <p className="font-semibold text-text-main">
                      Skill-Gap Analysis is temporarily unavailable
                    </p>
                    <p>
                      The AI engine could not complete your analysis right now. Check the notice
                      above or retry once the AI provider is available.
                    </p>
                  </CardContent>
                </Card>
              ) : insights ? (
                <div className="grid gap-6 lg:grid-cols-2">
                  <Card>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-text-main">
                          Skill Gap Analysis: {insights.skillGap.targetRole}
                        </h3>
                        <Badge tone="teal">{insights.skillGap.readinessScorePercent}% Ready</Badge>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-text-main">Current Strengths</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {insights.skillGap.currentStrengths.map((s) => (
                            <Badge key={s} tone="neutral">
                              {s}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-text-main">Priority Gaps</p>
                        {insights.skillGap.priorityGaps.map((gap) => (
                          <div
                            key={gap.skill}
                            className="rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <strong className="text-text-main">{gap.skill}</strong>
                              <Badge
                                tone={
                                  gap.gapLevel === "high"
                                    ? "violet"
                                    : gap.gapLevel === "medium"
                                      ? "neutral"
                                      : "teal"
                                }
                              >
                                {gap.gapLevel} gap
                              </Badge>
                            </div>
                            <p className="mt-1 text-text-secondary">{gap.recommendedAction}</p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="space-y-4">
                      <h3 className="text-base font-bold text-text-main">
                        Learning Progress Insights
                      </h3>
                      <p className="text-sm text-text-secondary">
                        {insights.progressInsights.summary}
                      </p>
                      <div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-3">
                        <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                          <p className="text-lg font-bold text-text-main">
                            {insights.progressInsights.activeCoursesCount}
                          </p>
                          <p className="text-xs text-text-secondary">Active</p>
                        </div>
                        <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                          <p className="text-lg font-bold text-text-main">
                            {insights.progressInsights.completedCoursesCount}
                          </p>
                          <p className="text-xs text-text-secondary">Completed</p>
                        </div>
                        <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                          <p className="text-lg font-bold text-text-main">
                            {insights.progressInsights.averageProgressPercent}%
                          </p>
                          <p className="text-xs text-text-secondary">Avg Progress</p>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-text-main">Recommended Actions</p>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-text-secondary">
                          {insights.progressInsights.recommendedActions.map((act, idx) => (
                            <li key={idx}>{act}</li>
                          ))}
                        </ul>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ) : null}
            </div>
          ) : null}

          {activeTab === "recommendations" ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-text-main">Smart Course Recommendations</h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={recommendationsBusy}
                  onClick={() => void handleLoadRecommendations()}
                >
                  {recommendationsBusy ? "Refreshing..." : "Refresh Picks"}
                </Button>
              </div>
              {recommendationsBusy ? (
                <LoadingState title="Finding tailored course recommendations..." />
              ) : recommendationsFailed ? (
                <Card>
                  <CardContent className="space-y-2 text-sm text-text-secondary">
                    <p className="font-semibold text-text-main">
                      Personalized recommendations unavailable right now
                    </p>
                    <p>
                      Browse our full published course catalog while the AI recommendation service
                      is offline or being configured.
                    </p>
                    <LinkButton to="/courses" variant="outline" size="sm">
                      Browse Full Catalog
                    </LinkButton>
                  </CardContent>
                </Card>
              ) : recommendations.length === 0 ? (
                <Card>
                  <CardContent className="text-sm text-text-secondary">
                    No un-enrolled recommendations matched right now—browse the full catalog to
                    explore new tracks.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {recommendations.map((rec) => (
                    <Card key={rec.courseId}>
                      <CardContent className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-bold text-text-main">{rec.title}</h3>
                            <p className="text-xs text-text-secondary">{rec.subtitle}</p>
                          </div>
                          <Badge tone="teal">{rec.matchScore}% match</Badge>
                        </div>
                        <p className="text-xs text-text-main">{rec.reason}</p>
                        <div className="flex items-center justify-between pt-2">
                          <span className="text-xs font-semibold text-text-secondary">
                            {rec.pricing.isFree
                              ? "Free"
                              : `${rec.pricing.currency} ${rec.pricing.amount}`}
                          </span>
                          <LinkButton to={`/courses/${rec.slug}`} variant="outline" size="sm">
                            Inspect Course
                          </LinkButton>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </Container>
      </section>
    </>
  );
}
