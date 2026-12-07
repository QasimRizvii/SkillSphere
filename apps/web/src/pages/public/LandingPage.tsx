import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type {
  BillingPlanConfigDto,
  CategoryDto,
  CourseReviewDto,
  CourseSummaryDto,
  TeacherProfileDto,
} from "@skillsphere/shared-types";
import {
  ArrowRight,
  Award,
  BarChart3,
  Bot,
  BrainCircuit,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  Database,
  GraduationCap,
  Layers,
  Lightbulb,
  Megaphone,
  Palette,
  Route as RouteIcon,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  UserCheck,
  Video,
} from "lucide-react";
import heroWorkspaceImg from "@/assets/hero-workspace.svg";
import teachStudioImg from "@/assets/teach-studio.svg";
import { PageMeta } from "@/components/common/PageMeta";
import { CatalogCourseCard } from "@/components/courses/CatalogCourseCard";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { BRAND } from "@/constants/brand";
import { getBillingPlans } from "@/services/billingService";
import { listCourseReviews } from "@/services/communityService";
import { listPublicCategories, listPublicCourses } from "@/services/courseService";
import { getPublicTeacherProfile } from "@/services/teacherService";
import { usePlatformStore } from "@/store/platformStore";
import { cn } from "@/utils/cn";
import { formatDateOnly } from "@/utils/dateTime";

type AiFeatureTabId = "tutor" | "roadmap" | "explainer" | "insights";

interface LearningDisciplineCard {
  id: string;
  name: string;
  summary: string;
  matchTerms: string[];
  queryTerm: string;
  icon: typeof BrainCircuit;
  accentClass: string;
}

const LEARNING_DISCIPLINES: LearningDisciplineCard[] = [
  {
    id: "ai",
    name: "AI",
    summary: "Generative AI, prompt architecture, RAG pipelines, and applied machine learning.",
    matchTerms: ["ai", "machine learning", "llm", "ml"],
    queryTerm: "AI",
    icon: BrainCircuit,
    accentClass: "bg-[#6C63FF]/10 text-[#6C63FF]",
  },
  {
    id: "programming",
    name: "Programming",
    summary: "Full-stack web development, TypeScript, APIs, databases, and scalable architecture.",
    matchTerms: ["programming", "software", "web", "engineering", "full-stack"],
    queryTerm: "Programming",
    icon: Code2,
    accentClass: "bg-blue-600/10 text-blue-600",
  },
  {
    id: "data-science",
    name: "Data Science",
    summary: "Python analytics, SQL modeling, statistics, experimentation, and BI dashboards.",
    matchTerms: ["data", "analytics", "science"],
    queryTerm: "Data Science",
    icon: Database,
    accentClass: "bg-teal-600/10 text-teal-700",
  },
  {
    id: "business",
    name: "Business",
    summary: "Product strategy, technical leadership, operations, and organizational execution.",
    matchTerms: ["business", "leadership", "management", "product"],
    queryTerm: "Business",
    icon: Briefcase,
    accentClass: "bg-indigo-600/10 text-indigo-600",
  },
  {
    id: "design",
    name: "Design",
    summary: "UI/UX craft, accessible component systems, prototyping, and interaction design.",
    matchTerms: ["design", "ui", "ux"],
    queryTerm: "Design",
    icon: Palette,
    accentClass: "bg-[#6C63FF]/10 text-[#6C63FF]",
  },
  {
    id: "cybersecurity",
    name: "Cybersecurity",
    summary: "Application security, threat modeling, identity hardening, and OWASP defense.",
    matchTerms: ["security", "cyber", "owasp"],
    queryTerm: "Cybersecurity",
    icon: ShieldCheck,
    accentClass: "bg-emerald-600/10 text-emerald-700",
  },
  {
    id: "marketing",
    name: "Marketing",
    summary: "Digital growth strategy, positioning, content distribution, and funnel analytics.",
    matchTerms: ["marketing", "growth", "seo"],
    queryTerm: "Marketing",
    icon: Megaphone,
    accentClass: "bg-amber-600/10 text-amber-700",
  },
  {
    id: "personal-development",
    name: "Personal Development",
    summary: "Executive communication, deep-work habits, technical writing, and career mastery.",
    matchTerms: ["personal", "communication", "career", "productivity"],
    queryTerm: "Communication",
    icon: TrendingUp,
    accentClass: "bg-sky-600/10 text-sky-700",
  },
];

const WHY_SKILLSPHERE_PILLARS = [
  {
    title: "Affordable Learning",
    description:
      "Start learning immediately in free community courses, with clear per-course pricing and accessible Learner Pro upgrades.",
    icon: Layers,
    tone: "bg-[#6C63FF]/10 text-[#6C63FF]",
  },
  {
    title: "Expert Teachers",
    description:
      "Educators submit academic or industry credentials for dedicated administrator review before publishing courses or hosting live sessions.",
    icon: UserCheck,
    tone: "bg-teal-600/10 text-teal-700",
  },
  {
    title: "Flexible Learning",
    description:
      "Combine self-paced video and article lessons with scheduled live workshops, synced resume progress, and verifiable certificates.",
    icon: Clock,
    tone: "bg-blue-600/10 text-blue-600",
  },
  {
    title: "Genuinely Available AI Tools",
    description:
      "Chat with a syllabus-grounded AI Tutor, build custom weekly study roadmaps, explain tough concepts, and track readiness inside AI Hub.",
    icon: Bot,
    tone: "bg-indigo-600/10 text-indigo-600",
  },
] as const;

const AI_SHOWCASE_TABS: Array<{
  id: AiFeatureTabId;
  label: string;
  badge: string;
  headline: string;
  summary: string;
  samplePrompt: string;
  sampleResponse: string;
  highlights: string[];
  icon: typeof Bot;
}> = [
  {
    id: "tutor",
    label: "AI Study Tutor",
    badge: "Curriculum-Grounded",
    headline: "Context-aware tutoring anchored to your enrolled lessons",
    summary:
      "Ask questions directly from the AI Hub or inside the Course Player's Ask SkillSphere drawer without losing context or leaking assessment answers.",
    samplePrompt: "How do idempotency keys stop duplicate webhook billing charges?",
    sampleResponse:
      "Store each gateway event ID in a unique-indexed ledger before applying balance or enrollment mutations so retried webhooks short-circuit safely.",
    highlights: [
      "Enforces enrollment checks before grounding answers on private lessons",
      "Provides non-spoiler pre-submission hints inside graded quizzes",
      "Persists conversation history scoped cleanly per learner account",
    ],
    icon: Bot,
  },
  {
    id: "roadmap",
    label: "Learning Roadmap",
    badge: "Goal-Driven Planning",
    headline: "Turn target career goals into weekly study milestones",
    summary:
      "Enter your target role, current experience tier, and available weekly hours to generate structured multi-week tracks you can save and revisit.",
    samplePrompt: "Goal: AI Backend Engineer • Level: Intermediate • 8 hrs/week",
    sampleResponse:
      "4-phase study plan: TypeScript APIs (Weeks 1–2) -> Vector Retrieval & Grounding (Weeks 3–4) -> Evaluation & Security (Week 5) -> Capstone.",
    highlights: [
      "Tailored to Beginner, Intermediate, or Advanced starting experience",
      "Maps realistic weekly study cadence to your available schedule",
      "Links straight to relevant courses inside the SkillSphere catalog",
    ],
    icon: RouteIcon,
  },
  {
    id: "explainer",
    label: "Topic Explainer",
    badge: "Adaptive Depth",
    headline: "Break down complex concepts at your exact depth level",
    summary:
      "Switch cleanly between Beginner intuition, Intermediate implementation trade-offs, and Advanced architecture internals for any technical concept.",
    samplePrompt: "Explain OAuth 2.0 PKCE + Refresh Token Rotation (Intermediate)",
    sampleResponse:
      "Structured walkthrough covering code challenges, single-use HttpOnly refresh rotation, and automatic reuse detection revoking compromised sessions.",
    highlights: [
      "Instant Beginner, Intermediate, and Advanced depth toggles",
      "Caches validated topic explanations cleanly to keep responses fast",
      "Actionable key takeaways and follow-up practice prompts",
    ],
    icon: Lightbulb,
  },
  {
    id: "insights",
    label: "Skill-Gap Insights",
    badge: "Progress & Readiness",
    headline: "Spot weak quiz areas and discover your next best course",
    summary:
      "Review readiness indicators, quiz mastery breakdown, and ranked published course recommendations matched to your actual learning history.",
    samplePrompt: "Analyze readiness across active enrollments and quiz scores",
    sampleResponse:
      "Highlights completed foundations, flags modules needing quiz review, and surfaces relevant next courses from the live published catalog.",
    highlights: [
      "Computed from real server-validated completion & quiz attempts",
      "Explains transparent match reasons for every recommendation",
      "Clear fallback handling without empty or misleading messages",
    ],
    icon: BarChart3,
  },
];

const POPULAR_LEARNING_PATHS = [
  {
    title: "AI & Applied LLM Engineering",
    summary:
      "Move from foundational prompting and Python APIs to production RAG architectures and security guardrails.",
    query: "AI",
    stages: [
      { level: "Beginner", topic: "AI Foundations & Prompt Engineering" },
      { level: "Intermediate", topic: "Retrieval-Augmented Generation & APIs" },
      { level: "Advanced", topic: "AI Evaluation, Quotas & Guardrails" },
    ],
    tone: "border-t-[#6C63FF]",
  },
  {
    title: "Full-Stack TypeScript Systems",
    summary:
      "Master React interfaces, REST/Socket API design, schema validation, and database-backed deployments.",
    query: "TypeScript",
    stages: [
      { level: "Beginner", topic: "Type-Safe React & Modern CSS" },
      { level: "Intermediate", topic: "Express APIs & MongoDB Modeling" },
      { level: "Advanced", topic: "Auth, Billing Webhooks & Testing" },
    ],
    tone: "border-t-blue-600",
  },
  {
    title: "Data Science & Product Analytics",
    summary:
      "Build fluency from SQL querying and clean visualization through experimentation and decision science.",
    query: "Data",
    stages: [
      { level: "Beginner", topic: "Data Literacy & Relational SQL" },
      { level: "Intermediate", topic: "Statistical Analysis & Metrics" },
      { level: "Advanced", topic: "Forecasting & Decision Systems" },
    ],
    tone: "border-t-teal-600",
  },
  {
    title: "Application Security & Cloud",
    summary:
      "Progress from web threat modeling and OWASP Top 10 hardening to zero-trust identity architectures.",
    query: "Security",
    stages: [
      { level: "Beginner", topic: "Web Security & Access Controls" },
      { level: "Intermediate", topic: "Session Security & MFA Systems" },
      { level: "Advanced", topic: "Cloud Defense & Audit Compliance" },
    ],
    tone: "border-t-indigo-600",
  },
] as const;

const QUICK_HERO_TOPICS = ["AI", "Programming", "Data Science", "Design", "Cybersecurity"] as const;

interface EnrichedInstructorCard {
  userId: string;
  displayName: string;
  headline: string;
  expertiseAreas: string[];
  isVerifiedEducator: boolean;
  avatarUrl: string | null;
  bio: string;
  publishedCourseCount: number;
}

interface FeaturedReviewItem {
  review: CourseReviewDto;
  courseTitle: string;
  courseSlug: string;
}

export function LandingPage() {
  const navigate = useNavigate();
  const cms = usePlatformStore((s) => s.cms);
  const settings = usePlatformStore((s) => s.settings);

  const [heroQuery, setHeroQuery] = useState("");
  const [liveCategories, setLiveCategories] = useState<CategoryDto[]>([]);
  const [liveCourses, setLiveCourses] = useState<CourseSummaryDto[]>([]);
  const [coursesLoaded, setCoursesLoaded] = useState(false);
  const [instructors, setInstructors] = useState<EnrichedInstructorCard[]>([]);
  const [featuredReviews, setFeaturedReviews] = useState<FeaturedReviewItem[]>([]);
  const [billingConfig, setBillingConfig] = useState<BillingPlanConfigDto | null>(null);
  const [activeAiTab, setActiveAiTab] = useState<AiFeatureTabId>("tutor");

  useEffect(() => {
    let active = true;

    listPublicCategories()
      .then((cats) => {
        if (active) setLiveCategories(cats);
      })
      .catch(() => {});

    getBillingPlans()
      .then((cfg) => {
        if (active) setBillingConfig(cfg);
      })
      .catch(() => {});

    listPublicCourses({ limit: 6, sort: "popular" })
      .then(async (res) => {
        if (!active) return;
        const courses = res.items;
        setLiveCourses(courses);
        setCoursesLoaded(true);

        // Deduplicate real instructors from published courses and enrich with public teacher profiles
        const instructorMap = new Map<string, EnrichedInstructorCard>();
        for (const c of courses) {
          const inst = c.instructor;
          if (!inst?.userId) continue;
          const existing = instructorMap.get(inst.userId);
          if (existing) {
            existing.publishedCourseCount += 1;
          } else {
            instructorMap.set(inst.userId, {
              userId: inst.userId,
              displayName: inst.displayName,
              headline: inst.headline,
              expertiseAreas: inst.expertiseAreas,
              isVerifiedEducator: inst.isVerifiedEducator,
              avatarUrl: null,
              bio: "",
              publishedCourseCount: 1,
            });
          }
        }

        const uniqueInstructors = Array.from(instructorMap.values()).slice(0, 4);
        if (uniqueInstructors.length > 0) {
          const profiles = await Promise.allSettled(
            uniqueInstructors.map((item) => getPublicTeacherProfile(item.userId)),
          );
          if (!active) return;
          const enriched = uniqueInstructors.map((item, idx) => {
            const settled = profiles[idx];
            const profile: TeacherProfileDto | null =
              settled?.status === "fulfilled" ? settled.value : null;
            return {
              ...item,
              bio: profile?.bio ?? "",
              headline: profile?.headline || item.headline,
              expertiseAreas:
                profile?.expertiseAreas && profile.expertiseAreas.length > 0
                  ? profile.expertiseAreas
                  : item.expertiseAreas,
            };
          });
          setInstructors(enriched);
        }

        // Load genuine verified reviews only from live published courses that actually have ratings
        const reviewedCourses = courses.filter((c) => c.ratingCount > 0).slice(0, 3);
        if (reviewedCourses.length > 0) {
          const reviewResponses = await Promise.allSettled(
            reviewedCourses.map((c) => listCourseReviews(c.id)),
          );
          if (!active) return;
          const collected: FeaturedReviewItem[] = [];
          reviewResponses.forEach((resItem, idx) => {
            const sourceCourse = reviewedCourses[idx];
            if (resItem.status === "fulfilled" && sourceCourse) {
              for (const review of resItem.value.reviews.slice(0, 2)) {
                if (review.comment?.trim()) {
                  collected.push({
                    review,
                    courseTitle: sourceCourse.title,
                    courseSlug: sourceCourse.slug,
                  });
                }
              }
            }
          });
          setFeaturedReviews(collected.slice(0, 3));
        }
      })
      .catch(() => {
        if (active) setCoursesLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const currentAiTab =
    AI_SHOWCASE_TABS.find((tab) => tab.id === activeAiTab) ?? AI_SHOWCASE_TABS[0]!;
  const proAnnualMonthly = billingConfig ? Math.round(billingConfig.proAnnualInr / 12) : 99;
  const proMonthly = billingConfig?.proMonthlyInr ?? 149;
  const teacherSharePct = 100 - (billingConfig?.platformCommissionPercent ?? 20);
  const freeAiLimit = settings?.freeDailyAiLimit ?? 10;
  const proAiLimit = settings?.proDailyAiLimit ?? 60;

  // Respect custom admin CMS overrides while ensuring legacy default taglines don't mask the redesigned hero
  const isLegacyCmsTitle =
    !cms?.heroTitle ||
    cms.heroTitle === "Learn Anything. Teach Everything. Grow Everywhere." ||
    cms.heroTitle === "Learn • Practice • Grow";
  const heroHeadline = isLegacyCmsTitle ? "Learn skills. Build your future." : cms.heroTitle;
  const isLegacyCmsSubtitle =
    !cms?.heroSubtitle ||
    cms.heroSubtitle.startsWith("Learn at your own pace with structured video courses") ||
    cms.heroSubtitle === "Structured learning platform";
  const heroDescription = isLegacyCmsSubtitle
    ? "Discover courses, learn from expert instructors and grow with personalized AI-powered learning."
    : cms.heroSubtitle;

  const disciplineTargets = useMemo(() => {
    return LEARNING_DISCIPLINES.map((discipline) => {
      const matchedCategory = liveCategories.find((cat) => {
        const hay = `${cat.name} ${cat.slug}`.toLowerCase();
        return discipline.matchTerms.some((term) => hay.includes(term));
      });
      const matchedLiveCoursesCount = matchedCategory
        ? liveCourses.filter((c) => c.categoryId === matchedCategory.id).length
        : liveCourses.filter((c) => {
            const hay = `${c.title} ${c.categoryName ?? ""} ${c.tags.join(" ")}`.toLowerCase();
            return discipline.matchTerms.some((term) => hay.includes(term));
          }).length;

      return {
        ...discipline,
        to: matchedCategory
          ? `/courses?category=${encodeURIComponent(matchedCategory.slug)}`
          : `/courses?q=${encodeURIComponent(discipline.queryTerm)}`,
        liveCount: matchedLiveCoursesCount,
      };
    });
  }, [liveCategories, liveCourses]);

  const handleHeroSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = heroQuery.trim();
    navigate(trimmed ? `/courses?q=${encodeURIComponent(trimmed)}` : "/courses");
  };

  return (
    <>
      <PageMeta
        title="Learn skills. Build your future."
        description={
          cms?.seoDescription ||
          "Discover courses, learn from expert instructors and grow with personalized AI-powered learning."
        }
      />

      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-border-subtle bg-white dark:bg-surface-card">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#6C63FF]/8 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl"
        />

        <Container className="relative py-12 sm:py-16 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy + Prominent Course Search */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#6C63FF]/25 bg-[#6C63FF]/8 px-3.5 py-1 text-xs font-semibold text-[#6C63FF]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{BRAND.name} AI · Global Learning Platform</span>
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#101B36] dark:text-text-main sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                Learn skills. Build your future.
                {heroHeadline !== "Learn skills. Build your future." ? (
                  <span className="mt-2 block text-xl font-bold text-[#6C63FF] sm:text-2xl">
                    {heroHeadline}
                  </span>
                ) : null}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-text-secondary sm:text-lg">
                {heroDescription}
              </p>

              {/* Prominent Hero Course Search Bar */}
              <form
                onSubmit={handleHeroSearch}
                role="search"
                aria-label="Search SkillSphere courses"
                className="mt-7 flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-2 shadow-sm dark:border-border-subtle dark:bg-surface-bg sm:flex-row sm:items-center"
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={heroQuery}
                    onChange={(e) => setHeroQuery(e.target.value)}
                    aria-label="Search for courses, topics, or skills"
                    placeholder="What do you want to learn today? (e.g., AI, TypeScript, Design)"
                    className="h-11 w-full rounded-xl bg-white pl-10 pr-3 text-sm text-[#101B36] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6C63FF]/35 dark:bg-surface-card dark:text-text-main"
                  />
                </div>
                <Button type="submit" variant="primary" size="lg" className="h-11 px-6">
                  Search Courses
                </Button>
              </form>

              <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-text-secondary">
                <span className="font-medium">Popular topics:</span>
                {QUICK_HERO_TOPICS.map((topic) => (
                  <Link
                    key={topic}
                    to={`/courses?q=${encodeURIComponent(topic)}`}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-medium text-[#101B36] transition hover:border-[#6C63FF]/40 hover:text-[#6C63FF] dark:border-border-subtle dark:bg-surface-card dark:text-text-main"
                  >
                    {topic}
                  </Link>
                ))}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <LinkButton to="/courses" variant="primary" size="lg">
                  Explore Courses
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
                <LinkButton to="/teach" variant="outline" size="lg">
                  Become a Teacher
                </LinkButton>
              </div>
            </div>

            {/* Right Clean Educational Photography & Visual Highlight */}
            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-[#F8FAFC] p-3 shadow-[0_24px_48px_-24px_rgba(16,27,54,0.22)] dark:border-border-subtle dark:bg-surface-bg sm:p-4">
                <img
                  src={heroWorkspaceImg}
                  alt="SkillSphere interactive course player, learning path, and AI Study Tutor workspace"
                  width={800}
                  height={580}
                  loading="eager"
                  className="aspect-[800/580] w-full rounded-2xl object-cover"
                />
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 dark:border-border-subtle dark:bg-surface-card">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Guided Study
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#101B36] dark:text-text-main">
                      Syllabus-Grounded AI
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 dark:border-border-subtle dark:bg-surface-card">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Live Learning
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#101B36] dark:text-text-main">
                      Self-Paced + Live Clinics
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 dark:border-border-subtle dark:bg-surface-card">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Credentials
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#6C63FF]">
                      Verifiable Certificates
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. LEARNING CATEGORIES (8 Disciplines) */}
      <section id="categories" className="bg-[#F8FAFC] py-16 dark:bg-surface-bg sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Learning Categories"
            eyebrowTone="violet"
            title="Explore skills across 8 career-focused disciplines"
            description="Select any discipline to browse matching published courses inside our catalog."
            action={
              <LinkButton to="/courses" variant="outline" size="sm">
                View All Courses
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            }
          />

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {disciplineTargets.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  className="group block h-full rounded-2xl focus:outline-none"
                >
                  <Card
                    interactive
                    className="h-full border-slate-200/90 bg-white dark:border-border-subtle dark:bg-surface-card"
                  >
                    <CardContent className="flex h-full flex-col p-6">
                      <div className="flex items-center justify-between gap-3">
                        <div
                          className={cn(
                            "inline-flex h-11 w-11 items-center justify-center rounded-xl",
                            item.accentClass,
                          )}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        {item.liveCount > 0 ? (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#101B36] dark:bg-surface-muted dark:text-text-main">
                            {item.liveCount} {item.liveCount === 1 ? "course" : "courses"}
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-surface-muted dark:text-text-secondary">
                            Explore track
                          </span>
                        )}
                      </div>
                      <h3 className="mt-4 text-base font-bold text-[#101B36] transition group-hover:text-[#6C63FF] dark:text-text-main">
                        {item.name}
                      </h3>
                      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600 dark:text-text-secondary">
                        {item.summary}
                      </p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#6C63FF]">
                        Browse {item.name}
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </Container>
      </section>

      {/* 3. FEATURED COURSES (Live API Data Only) */}
      <section
        id="featured-courses"
        className="border-y border-border-subtle bg-white py-16 dark:bg-surface-card sm:py-20"
      >
        <Container>
          <SectionHeading
            eyebrow="Featured Courses"
            eyebrowTone="teal"
            title="Learn directly from published curricula and hands-on lessons"
            description="Every course card below reflects live published catalog data—real instructors, lesson duration, difficulty level, verified ratings, and transparent pricing."
            action={
              <LinkButton to="/courses" variant="primary" size="sm">
                Open Course Catalog
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            }
          />

          {!coursesLoaded ? (
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((skeletonIdx) => (
                <div
                  key={skeletonIdx}
                  className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-slate-100 dark:border-border-subtle dark:bg-surface-muted"
                />
              ))}
            </div>
          ) : liveCourses.length > 0 ? (
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {liveCourses.map((course) => (
                <CatalogCourseCard key={course.id} course={course} />
              ))}
            </div>
          ) : (
            <Card className="mt-10 border-dashed border-slate-300 bg-[#F8FAFC] dark:border-border-subtle dark:bg-surface-bg">
              <CardContent className="flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center">
                <div className="max-w-xl">
                  <Badge tone="violet">Live Catalog Connected</Badge>
                  <h3 className="mt-3 text-xl font-bold text-[#101B36] dark:text-text-main">
                    Published courses appear here as educators launch new classes
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-text-secondary">
                    This environment currently has zero published courses in the catalog.
                    Instructors and administrators can create, moderate, and publish courses inside
                    Course Studio to make them immediately available to students here.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <LinkButton to="/courses" variant="outline">
                    Browse Catalog
                  </LinkButton>
                  <LinkButton to="/teach" variant="primary">
                    Become a Teacher
                  </LinkButton>
                </div>
              </CardContent>
            </Card>
          )}
        </Container>
      </section>

      {/* 4. WHY SKILLSPHERE */}
      <section className="bg-[#F8FAFC] py-16 dark:bg-surface-bg sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Why SkillSphere"
            eyebrowTone="blue"
            title="Built around serious skill outcomes, not shortcuts"
            description="Every workflow prioritizes practical instruction, transparent pricing, and verified academic integrity."
            action={
              <LinkButton to="/how-it-works" variant="outline" size="sm">
                How SkillSphere Works
              </LinkButton>
            }
          />

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_SKILLSPHERE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Card
                  key={pillar.title}
                  className="h-full border-slate-200/90 bg-white dark:border-border-subtle dark:bg-surface-card"
                >
                  <CardContent className="flex h-full flex-col p-6">
                    <div
                      className={cn(
                        "inline-flex h-11 w-11 items-center justify-center rounded-xl",
                        pillar.tone,
                      )}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 text-base font-bold text-[#101B36] dark:text-text-main">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-text-secondary">
                      {pillar.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </Container>
      </section>

      {/* 5. AI-POWERED LEARNING (Premium Dark Navy #101B36 Section) */}
      <section className="relative overflow-hidden bg-[#101B36] py-16 text-white sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-96 w-96 rounded-full bg-[#6C63FF]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-80 w-80 rounded-full bg-teal-400/12 blur-3xl"
        />

        <Container className="relative">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#6C63FF]/45 bg-[#6C63FF]/15 px-3.5 py-1 text-xs font-semibold text-[#C7C4FF]">
                <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                SkillSphere AI Hub
              </div>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                AI-powered learning grounded in real curriculum
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                Every learner gets up to {freeAiLimit} free AI study interactions per day (or{" "}
                {proAiLimit}/day on Learner Pro)—directly connected to enrolled lessons, graded
                assessments, and course catalog recommendations.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <LinkButton to="/ai-hub" variant="primary" size="lg">
                Open AI Learning Hub
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </LinkButton>
              <LinkButton to="/courses?q=AI" variant="outline-light" size="lg">
                Browse AI Courses
              </LinkButton>
            </div>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <div
              role="tablist"
              aria-label="AI Learning capabilities"
              className="grid gap-3 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1"
            >
              {AI_SHOWCASE_TABS.map((tab) => {
                const Icon = tab.icon;
                const isSelected = activeAiTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveAiTab(tab.id)}
                    className={cn(
                      "flex items-start gap-3.5 rounded-2xl border p-4 text-left transition",
                      isSelected
                        ? "border-[#6C63FF] bg-[#6C63FF]/18 shadow-lg"
                        : "border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10",
                    )}
                  >
                    <div
                      className={cn(
                        "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        isSelected ? "bg-[#6C63FF] text-white" : "bg-white/10 text-slate-200",
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                        {tab.badge}
                      </span>
                      <p className="mt-0.5 text-sm font-bold text-white">{tab.label}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-8">
              <div className="rounded-3xl border border-white/12 bg-white/[0.06] p-6 backdrop-blur-sm sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#B6B1FF]">
                      {currentAiTab.badge}
                    </span>
                    <h3 className="mt-1 text-xl font-bold text-white">{currentAiTab.headline}</h3>
                  </div>
                  <Link
                    to="/ai-hub"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#6C63FF] hover:bg-[#6C63FF]"
                  >
                    Launch Tool
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-slate-300">
                  {currentAiTab.summary}
                </p>

                <div className="mt-5 rounded-2xl border border-white/10 bg-[#0B1328] p-4 sm:p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Example Workflow
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-[#C7C4FF]">
                    &ldquo;{currentAiTab.samplePrompt}&rdquo;
                  </p>
                  <p className="mt-2 border-l-2 border-teal-400 pl-3 text-xs leading-relaxed text-slate-200 sm:text-sm">
                    {currentAiTab.sampleResponse}
                  </p>
                </div>

                <ul className="mt-5 grid gap-2.5 sm:grid-cols-3">
                  {currentAiTab.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-relaxed text-slate-200"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-300"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 6. POPULAR LEARNING PATHS (Beginner to Advanced) */}
      <section
        id="learning-paths"
        className="border-b border-border-subtle bg-white py-16 dark:bg-surface-card sm:py-20"
      >
        <Container>
          <SectionHeading
            eyebrow="Popular Learning Paths"
            eyebrowTone="violet"
            title="Beginner-to-advanced journeys tailored to real careers"
            description="Follow clear progression stages from fundamentals to architecture—or generate a custom weekly roadmap in seconds inside AI Hub."
            action={
              <LinkButton to="/ai-hub?tab=roadmap" variant="outline" size="sm">
                Build Custom Roadmap
                <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            }
          />

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {POPULAR_LEARNING_PATHS.map((path) => (
              <Card
                key={path.title}
                className={cn(
                  "flex h-full flex-col border-slate-200/90 border-t-4 bg-[#F8FAFC] dark:border-border-subtle dark:bg-surface-bg",
                  path.tone,
                )}
              >
                <CardContent className="flex flex-1 flex-col p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg font-bold text-[#101B36] dark:text-text-main">
                      {path.title}
                    </h3>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6C63FF] ring-1 ring-slate-200 dark:bg-surface-card dark:ring-border-subtle">
                      <Target className="h-3 w-3" aria-hidden="true" />3 Stages
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-text-secondary">
                    {path.summary}
                  </p>

                  <ol className="mt-5 space-y-2.5">
                    {path.stages.map((stage, idx) => (
                      <li
                        key={stage.topic}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs dark:border-border-subtle dark:bg-surface-card"
                      >
                        <span className="flex items-center gap-2.5 font-semibold text-[#101B36] dark:text-text-main">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#6C63FF]/12 text-[11px] font-bold text-[#6C63FF]">
                            {idx + 1}
                          </span>
                          {stage.topic}
                        </span>
                        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-surface-muted dark:text-text-secondary">
                          {stage.level}
                        </span>
                      </li>
                    ))}
                  </ol>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4 dark:border-border-subtle">
                    <Link
                      to={`/courses?q=${encodeURIComponent(path.query)}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6C63FF] hover:underline"
                    >
                      Explore {path.query} Courses
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/ai-hub?tab=roadmap"
                      className="text-xs font-medium text-slate-600 hover:text-[#101B36] dark:text-text-secondary dark:hover:text-text-main"
                    >
                      Customize schedule →
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      {/* 7. EXPERT INSTRUCTORS (Genuine Verified Profiles Only) */}
      <section id="instructors" className="bg-[#F8FAFC] py-16 dark:bg-surface-bg sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Expert Instructors"
            eyebrowTone="teal"
            title="Learn with vetted educators reviewed for subject mastery"
            description="Every SkillSphere instructor passes identity and credential review by administrators before publishing courses or leading live sessions."
            action={
              <LinkButton to="/teach" variant="outline" size="sm">
                Instructor Standards
              </LinkButton>
            }
          />

          {instructors.length > 0 ? (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {instructors.map((inst) => (
                <Card
                  key={inst.userId}
                  className="h-full border-slate-200/90 bg-white dark:border-border-subtle dark:bg-surface-card"
                >
                  <CardContent className="flex h-full flex-col p-6">
                    <div className="flex items-center gap-3.5">
                      <UserAvatar src={inst.avatarUrl} name={inst.displayName} size="lg" />
                      <div className="min-w-0">
                        <h3 className="flex items-center gap-1 truncate text-base font-bold text-[#101B36] dark:text-text-main">
                          <span className="truncate">{inst.displayName}</span>
                          {inst.isVerifiedEducator ? (
                            <Award
                              className="h-4 w-4 shrink-0 text-teal-600"
                              aria-label="Verified Educator"
                            />
                          ) : null}
                        </h3>
                        <p className="truncate text-xs text-slate-600 dark:text-text-secondary">
                          {inst.headline || "Verified SkillSphere Instructor"}
                        </p>
                      </div>
                    </div>

                    {inst.bio ? (
                      <p className="mt-4 line-clamp-3 flex-1 text-xs leading-relaxed text-slate-600 dark:text-text-secondary">
                        {inst.bio}
                      </p>
                    ) : (
                      <p className="mt-4 flex-1 text-xs leading-relaxed text-slate-600 dark:text-text-secondary">
                        Teaching {inst.publishedCourseCount} published{" "}
                        {inst.publishedCourseCount === 1 ? "course" : "courses"} on SkillSphere.
                      </p>
                    )}

                    {inst.expertiseAreas.length > 0 ? (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {inst.expertiseAreas.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-surface-muted dark:text-text-secondary"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-4 border-t border-slate-200/80 pt-3 text-xs font-semibold text-[#6C63FF] dark:border-border-subtle">
                      <Link
                        to={`/courses?q=${encodeURIComponent(inst.displayName)}`}
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        View Courses ({inst.publishedCourseCount})
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              <Card className="border-slate-200/90 bg-white dark:border-border-subtle dark:bg-surface-card">
                <CardContent className="p-6">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#101B36] dark:text-text-main">
                    Verified Credentials Review
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-text-secondary">
                    Educator applicants verify their email and upload supporting credentials before
                    administrators approve publishing access.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-slate-200/90 bg-white dark:border-border-subtle dark:bg-surface-card">
                <CardContent className="p-6">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#6C63FF]/10 text-[#6C63FF]">
                    <GraduationCap className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#101B36] dark:text-text-main">
                    Moderated Course Quality
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-text-secondary">
                    Every curriculum, lesson resource, and quiz assessment undergoes moderation so
                    published classes stay structured and dependable.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-slate-200/90 bg-white dark:border-border-subtle dark:bg-surface-card">
                <CardContent className="flex h-full flex-col justify-between p-6">
                  <div>
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600">
                      <Video className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#101B36] dark:text-text-main">
                      Instructor Profiles Live on Launch
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-text-secondary">
                      Verified teacher cards appear automatically here as soon as instructors
                      publish courses in this workspace.
                    </p>
                  </div>
                  <Link
                    to="/teach/apply"
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#6C63FF] hover:underline"
                  >
                    Apply to Teach on SkillSphere
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </CardContent>
              </Card>
            </div>
          )}
        </Container>
      </section>

      {/* 8. BECOME A TEACHER */}
      <section
        id="become-a-teacher"
        className="border-y border-border-subtle bg-white py-16 dark:bg-surface-card sm:py-20"
      >
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-[#F8FAFC] p-3 shadow-sm dark:border-border-subtle dark:bg-surface-bg">
                <img
                  src={teachStudioImg}
                  alt="SkillSphere educator studio showing course authoring, quiz builder, and payouts"
                  width={720}
                  height={520}
                  loading="lazy"
                  className="aspect-[720/520] w-full rounded-2xl object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6">
              <Badge tone="violet">Teach on SkillSphere</Badge>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#101B36] dark:text-text-main sm:text-4xl">
                Share your expertise and earn {teacherSharePct}% on paid course sales
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-text-secondary">
                Apply from your existing SkillSphere account with zero upfront monthly studio fees.
                Build structured sections, upload videos or PDFs, generate draft quizzes with AI,
                host live workshops, and track monthly payouts transparently.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-[#101B36] dark:text-text-main">
                {[
                  "Keep ownership of your recorded courses, lesson slides, and curriculum materials",
                  `Retain ${teacherSharePct}% creator revenue share with transparent monthly earnings ledger`,
                  "Schedule live classes and reply directly to student questions in course Q&A",
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#6C63FF]"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <LinkButton to="/teach/apply" variant="primary" size="lg">
                  Apply to Become a Teacher
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
                <LinkButton to="/teach" variant="outline" size="lg">
                  Explore Teaching Guide
                </LinkButton>
                <Link
                  to="/teacher-agreement"
                  className="px-2 py-2 text-xs font-semibold text-slate-600 hover:text-[#6C63FF] dark:text-text-secondary"
                >
                  Read Revenue Terms
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 9. GENUINE TESTIMONIALS & REVIEWS (Shown Strictly From Live DB Reviews When Available) */}
      <section id="reviews" className="bg-[#F8FAFC] py-16 dark:bg-surface-bg sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Learner Reviews"
            eyebrowTone="teal"
            title="Verified feedback from enrolled students"
            description="Reviews displayed here come exclusively from authenticated learners enrolled in published SkillSphere courses—never fabricated testimonials."
            action={
              <LinkButton to="/courses" variant="outline" size="sm">
                Browse Rated Courses
              </LinkButton>
            }
          />

          {featuredReviews.length > 0 ? (
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {featuredReviews.map(({ review, courseTitle, courseSlug }) => (
                <Card
                  key={review.id}
                  className="h-full border-slate-200/90 bg-white dark:border-border-subtle dark:bg-surface-card"
                >
                  <CardContent className="flex h-full flex-col p-6">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={cn(
                              "h-4 w-4",
                              i < review.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300 dark:text-slate-600",
                            )}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      <Badge tone="teal">Verified Enrollment</Badge>
                    </div>

                    <p className="mt-4 flex-1 text-sm leading-relaxed text-[#101B36] dark:text-text-main">
                      &ldquo;{review.comment}&rdquo;
                    </p>

                    <div className="mt-5 border-t border-slate-200/80 pt-3.5 text-xs dark:border-border-subtle">
                      <p className="font-bold text-[#101B36] dark:text-text-main">
                        {review.reviewerName}
                      </p>
                      <Link
                        to={`/courses/${courseSlug}`}
                        className="mt-0.5 block truncate font-medium text-[#6C63FF] hover:underline"
                      >
                        {courseTitle}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-text-secondary">
                        {formatDateOnly(review.createdAt)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="mt-10 border-slate-200/90 bg-white dark:border-border-subtle dark:bg-surface-card">
              <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                  <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300">
                    <Compass className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#101B36] dark:text-text-main">
                      Verified learner reviews appear once enrolled students rate courses
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-text-secondary">
                      Only learners with an active enrollment on a published course can submit a
                      verified rating and review.
                    </p>
                  </div>
                </div>
                <LinkButton to="/courses" variant="outline" size="sm">
                  Explore Courses
                </LinkButton>
              </CardContent>
            </Card>
          )}
        </Container>
      </section>

      {/* 10. PRICING & MEMBERSHIP */}
      <section
        id="pricing"
        className="border-t border-border-subtle bg-white py-16 dark:bg-surface-card sm:py-20"
      >
        <Container>
          <SectionHeading
            eyebrow="Pricing & Membership"
            eyebrowTone="violet"
            title="Start free—upgrade to Learner Pro only when you want deeper AI capacity"
            description={
              cms?.pricingNote ||
              "Transparent membership options aligned directly to platform settings and billing plans."
            }
            action={
              <LinkButton to="/pricing" variant="outline" size="sm">
                Full Pricing Comparison
              </LinkButton>
            }
          />

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {/* Free Starter */}
            <Card className="flex h-full flex-col border-slate-200/90 bg-[#F8FAFC] dark:border-border-subtle dark:bg-surface-bg">
              <CardContent className="flex flex-1 flex-col p-7">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Free Starter
                </span>
                <p className="mt-2 text-3xl font-extrabold text-[#101B36] dark:text-text-main">
                  ₹0 <span className="text-sm font-medium text-slate-500">/ forever</span>
                </p>
                <p className="mt-2 text-sm text-slate-600 dark:text-text-secondary">
                  Access free published courses, open live workshops, and verifiable certificates.
                </p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm text-[#101B36] dark:text-text-main">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                    <span>Unlimited enrollment in free catalog courses</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                    <span>{freeAiLimit} daily AI Tutor &amp; Roadmap requests</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                    <span>Publicly verifiable course completion certificates</span>
                  </li>
                </ul>
                <LinkButton to="/register" variant="outline" className="mt-7 w-full">
                  Create Free Account
                </LinkButton>
              </CardContent>
            </Card>

            {/* Learner Pro */}
            <Card className="flex h-full flex-col border-2 border-[#6C63FF] bg-white shadow-[0_18px_40px_-24px_rgba(108,99,255,0.45)] dark:bg-surface-card">
              <CardContent className="flex flex-1 flex-col p-7">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#6C63FF]">
                    Learner Pro
                  </span>
                  <Badge tone="violet">Most Popular</Badge>
                </div>
                <p className="mt-2 text-3xl font-extrabold text-[#101B36] dark:text-text-main">
                  ₹{proAnnualMonthly}{" "}
                  <span className="text-sm font-medium text-slate-500">
                    / mo billed annually (₹{proMonthly}/mo monthly)
                  </span>
                </p>
                <p className="mt-2 text-sm text-slate-600 dark:text-text-secondary">
                  Built for active career builders wanting expanded AI study mentoring and insights.
                </p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm text-[#101B36] dark:text-text-main">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#6C63FF]" />
                    <span>Everything in Free Starter included</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#6C63FF]" />
                    <span>{proAiLimit} daily AI Tutor, Roadmap &amp; Explainer requests</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#6C63FF]" />
                    <span>Priority access to Skill-Gap &amp; Readiness analytics</span>
                  </li>
                </ul>
                <LinkButton to="/pricing" variant="primary" className="mt-7 w-full">
                  View Learner Pro Plans
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
              </CardContent>
            </Card>

            {/* Institutional */}
            <Card className="flex h-full flex-col border-slate-200/90 bg-[#F8FAFC] dark:border-border-subtle dark:bg-surface-bg">
              <CardContent className="flex flex-1 flex-col p-7">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Teams &amp; Institutions
                  </span>
                </div>
                <p className="mt-2 text-3xl font-extrabold text-[#101B36] dark:text-text-main">
                  Custom{" "}
                  <span className="text-sm font-medium text-slate-500">cohort licensing</span>
                </p>
                <p className="mt-2 text-sm text-slate-600 dark:text-text-secondary">
                  Designed for universities, bootcamps, and engineering organizations training
                  cohorts.
                </p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm text-[#101B36] dark:text-text-main">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <span>Bulk Learner Pro seats and curated study tracks</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <span>Dedicated instructor onboarding &amp; private cohorts</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <span>Centralized verification &amp; administrator oversight</span>
                  </li>
                </ul>
                <LinkButton to="/institutional" variant="outline" className="mt-7 w-full">
                  Explore Institutional Plans
                </LinkButton>
              </CardContent>
            </Card>
          </div>
        </Container>
      </section>
    </>
  );
}
