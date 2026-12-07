import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { BillingPlanConfigDto, CourseSummaryDto } from "@skillsphere/shared-types";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  GraduationCap,
  HelpCircle,
  Layers,
  MessageSquare,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Video,
} from "lucide-react";
import { DemoNoticeBanner } from "@/components/common/DemoNoticeBanner";
import { PageMeta } from "@/components/common/PageMeta";
import { CatalogCourseCard } from "@/components/courses/CatalogCourseCard";
import { CategoryCard } from "@/components/courses/CategoryCard";
import { CourseCard } from "@/components/courses/CourseCard";
import { CoursePreviewModal } from "@/components/courses/CoursePreviewModal";
import { Badge } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { BRAND } from "@/constants/brand";
import { DEMO_CATEGORIES } from "@/data/categories";
import { DEMO_COURSES } from "@/data/courses";
import { getBillingPlans } from "@/services/billingService";
import { listPublicCourses } from "@/services/courseService";
import { usePlatformStore } from "@/store/platformStore";
import type { DemoCourse } from "@/types/app";
import { cn } from "@/utils/cn";

type WorkspacePreviewTab = "tutor" | "player" | "live" | "certificate";

const WORKSPACE_TABS: Array<{
  id: WorkspacePreviewTab;
  label: string;
  tag: string;
  title: string;
  summary: string;
  actionLabel: string;
  actionTo: string;
  highlights: string[];
}> = [
  {
    id: "tutor",
    label: "AI Tutor & Paths",
    tag: "Available in AI Hub",
    title: "Syllabus-grounded answers and weekly study plans",
    summary:
      "Ask conceptual or debugging questions inside your AI Hub or directly inside the course player, and turn target career goals into structured weekly milestones.",
    actionLabel: "Open AI Learning Hub",
    actionTo: "/ai-hub",
    highlights: [
      "Cited explanations anchored to lessons you are enrolled in",
      "Topic explainer adjustable between Beginner, Intermediate, and Advanced",
      "Fallback rule-based mode works reliably even without external LLM keys",
    ],
  },
  {
    id: "player",
    label: "Courses & Quizzes",
    tag: "Server-Validated LMS",
    title: "Interactive video lessons, resources, and graded quizzes",
    summary:
      "Study at your own pace with resume sync across lessons, server-checked multiple-choice assessments, mistake explanations, and per-question AI hints.",
    actionLabel: "Browse Course Catalog",
    actionTo: "/courses",
    highlights: [
      "Free preview lessons accessible before enrolling",
      "Completion percentages computed strictly on the backend",
      "Course Q&A thread inside every enrolled player",
    ],
  },
  {
    id: "live",
    label: "Live Classes",
    tag: "Real-Time Cohorts",
    title: "Scheduled instructor workshops with attendance tracking",
    summary:
      "Reserve seats for open workshops or enrolled-only office hours, receive live start notifications, and join directly through protected room links.",
    actionLabel: "Explore Live Schedule",
    actionTo: "/live-classes",
    highlights: [
      "Room links stay private until you register and join",
      "Real-time direct messaging with instructors and peers",
      "Works with Jitsi, LiveKit, Daily, or local sandbox rooms",
    ],
  },
  {
    id: "certificate",
    label: "Certificates",
    tag: "Public Verification",
    title: "Verifiable completion credentials for completed tracks",
    summary:
      "Finish required lessons and pass required course assessments to receive a unique certificate number that employers or peers can verify publicly.",
    actionLabel: "Verify a Certificate",
    actionTo: "/verify",
    highlights: [
      "Privacy-safe public verification displays learner & course snapshot only",
      "Accessible anytime from your Learner Dashboard",
      "Revoked automatically only if a paid order is refunded",
    ],
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Browse Free & Paid Courses",
    description:
      "Filter the catalog by topic, difficulty level, language, or price, and inspect full section outlines and free-preview lessons before enrolling.",
    icon: Compass,
  },
  {
    step: "02",
    title: "Generate Your AI Study Path",
    description:
      "Enter your target role, experience level, and weekly hours in the AI Hub to receive an organized milestone sequence and study schedule.",
    icon: RouteIcon,
  },
  {
    step: "03",
    title: "Learn, Ask Questions & Practice Live",
    description:
      "Complete self-paced lessons, unblock doubts via the syllabus-aware AI Tutor or course Q&A, attend scheduled live classes, and test yourself with quizzes.",
    icon: Bot,
  },
  {
    step: "04",
    title: "Track Analytics & Earn Credentials",
    description:
      "Review quiz averages and skill-gap insights in one dashboard, collect publicly verifiable certificates, or apply to become a verified educator.",
    icon: Award,
  },
] as const;

const LEARNER_AND_AI_FEATURES = [
  {
    title: "AI Personal Tutor",
    description:
      "Learn at your own pace with a conversational assistant inside the AI Hub and course player. Ask debugging or concept questions while studying and receive cited answers grounded strictly in the curriculum you are allowed to access.",
    usageHint: "Open AI Hub or click Ask SkillSphere inside any lesson",
    icon: Bot,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
  {
    title: "Personalized Learning Paths",
    description:
      "Turn a career goal—such as AI backend engineering or frontend architecture—into an actionable multi-step roadmap based on your current level and weekly study hours, complete with recommended focus blocks.",
    usageHint: "Generate and save multiple study roadmaps from Learning Roadmap",
    icon: RouteIcon,
    tone: "bg-brand-secondary/10 text-brand-secondary",
  },
  {
    title: "AI Course Recommendations",
    description:
      "Stop guessing what to study next. SkillSphere compares your active enrollments, completed lessons, and quiz outcomes against published courses to rank next steps with transparent match reasons.",
    usageHint: "Review ranked next-course picks inside Recommendations",
    icon: Layers,
    tone: "bg-brand-accent/10 text-teal-700",
  },
  {
    title: "Interactive Self-Paced Courses",
    description:
      "Study structured multi-section courses combining video lessons, technical articles, downloadable resources, and free-preview modules so you can evaluate teaching quality before enrolling.",
    usageHint: "Enroll instantly in free courses or checkout paid courses",
    icon: BookOpen,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
  {
    title: "Teacher-Led Live Learning",
    description:
      "Join scheduled live workshops and cohort Q&A clinics led by verified instructors. Reserve a seat from the Live lobby, track attendance automatically, and receive real-time alerts when sessions start.",
    usageHint: "Reserve open sessions or course-restricted live clinics",
    icon: Video,
    tone: "bg-brand-secondary/10 text-brand-secondary",
  },
  {
    title: "AI Quiz & Assessment Engine",
    description:
      "Test your understanding with multiple-choice assessments graded strictly on the server. Request pre-submission AI hints without spoiling answers, view score feedback, and review clear explanations after grading.",
    usageHint: "Quiz lessons require a passing score before marking complete",
    icon: ClipboardCheck,
    tone: "bg-brand-accent/10 text-teal-700",
  },
  {
    title: "Server-Side Progress Tracking",
    description:
      "Every finished video, article, and passed quiz updates your enrollment percentage reliably on the backend, letting you resume your exact lesson across sessions and devices.",
    usageHint: "Track Active, Completed, and Certificate tabs in Dashboard",
    icon: CheckCircle2,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
  {
    title: "Learning Analytics & Skill-Gap Insights",
    description:
      "Monitor active enrollments, completion pace, quiz score averages, and readiness scores in one place, with clear recommendations highlighting weak topics to revisit next.",
    usageHint: "View Skill Gap & Insights tab inside AI Learning Hub",
    icon: BarChart3,
    tone: "bg-brand-secondary/10 text-brand-secondary",
  },
] as const;

const COMMUNITY_AND_EDUCATOR_FEATURES = [
  {
    title: "Doubt Solving & Direct Messaging",
    description:
      "Post lesson-specific Q&A threads inside the course player for peers and instructors to answer, or message collaborators directly through real-time Socket.IO conversations.",
    icon: MessageSquare,
  },
  {
    title: "Course Creation Studio",
    description:
      "Approved instructors build multi-section curricula, attach quizzes or AI-drafted question sets, upload cover artwork, set INR/USD pricing, and submit drafts for quality moderation.",
    icon: GraduationCap,
  },
  {
    title: "Teacher Registration & Approval",
    description:
      "One unified SkillSphere account supports both learning and teaching. Verify your email, upload supporting credentials securely, and undergo isolated administrator review before publishing.",
    icon: UserCheck,
  },
  {
    title: "Certificates & Achievements",
    description:
      "Completing 100% of lessons and passing all required assessments automatically issues a tamper-resistant certificate with a public verification URL for employers and institutions.",
    icon: Award,
  },
] as const;

export function LandingPage() {
  const cms = usePlatformStore((s) => s.cms);
  const settings = usePlatformStore((s) => s.settings);
  const [previewCourse, setPreviewCourse] = useState<DemoCourse | null>(null);
  const [liveCourses, setLiveCourses] = useState<CourseSummaryDto[]>([]);
  const [billingConfig, setBillingConfig] = useState<BillingPlanConfigDto | null>(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<WorkspacePreviewTab>("tutor");
  const featuredCourses = DEMO_COURSES.filter((course) => course.featured).slice(0, 3);
  const currentTab = WORKSPACE_TABS.find((t) => t.id === activeWorkspaceTab) ?? WORKSPACE_TABS[0]!;

  useEffect(() => {
    let active = true;
    listPublicCourses({ limit: 3, sort: "popular" })
      .then((res) => {
        if (active && res.items.length > 0) setLiveCourses(res.items);
      })
      .catch(() => {});
    getBillingPlans()
      .then((cfg) => {
        if (active) setBillingConfig(cfg);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const proAnnualMonthly = billingConfig ? Math.round(billingConfig.proAnnualInr / 12) : 99;
  const proMonthly = billingConfig?.proMonthlyInr ?? 149;
  const teacherSharePct = 100 - (billingConfig?.platformCommissionPercent ?? 20);

  return (
    <>
      <PageMeta
        title="Learn Anything. Teach Everything. Grow Everywhere."
        description="SkillSphere is an AI-powered learning and teaching platform combining self-paced courses, live instructor-led classes, graded quizzes, verified certificates, and study roadmaps."
      />

      {/* Hero Section */}
      <section className="relative border-b border-border-subtle bg-surface-card">
        <div
          aria-hidden="true"
          className="bg-subtle-grid pointer-events-none absolute inset-0 opacity-75"
        />
        <Container className="relative py-14 sm:py-20 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="violet">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {cms?.heroEyebrow || "Global AI Learning & Teaching Platform"}
                </Badge>
                <Badge tone="teal">Free Starter Access · Verified Educators</Badge>
              </div>

              <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-text-main sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
                {settings?.siteName || BRAND.name}
                <span className="mt-2.5 block text-2xl font-bold text-brand-primary sm:text-3xl">
                  {cms?.heroTitle || BRAND.tagline}
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-text-secondary sm:text-[17px]">
                {cms?.heroSubtitle ||
                  "Learn at your own pace with structured video courses, scheduled live classes with vetted instructors, and an AI study assistant grounded in your lesson syllabus—or apply from the same account to publish and monetize courses globally."}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <LinkButton to="/courses" variant="primary" size="lg">
                  {cms?.heroPrimaryCtaLabel || "Explore Courses"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
                <LinkButton to="/register" variant="outline" size="lg">
                  {cms?.heroSecondaryCtaLabel || "Start Learning Free"}
                </LinkButton>
                <LinkButton to="/how-it-works" variant="ghost" size="lg">
                  How It Works
                </LinkButton>
              </div>

              <dl className="mt-10 grid grid-cols-1 gap-4 border-t border-border-subtle pt-7 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-text-secondary">
                    Unified Identity
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-text-main">
                    Learn &amp; Teach from One Account
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-text-secondary">
                    Delivery Formats
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-text-main">
                    Self-Paced + Live Classes
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-text-secondary">
                    Entry &amp; AI Plans
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-teal-700 dark:text-teal-300">
                    ₹0 Starter · ₹{proAnnualMonthly}/mo Pro
                  </dd>
                </div>
              </dl>
            </div>

            {/* Interactive Platform Preview Card */}
            <div className="lg:col-span-6">
              <Card className="overflow-hidden border-border-subtle bg-surface-card shadow-[0_18px_40px_-20px_rgba(15,23,42,0.18)]">
                <div className="border-b border-border-subtle bg-surface-bg px-5 py-4 sm:px-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-primary text-white">
                        <GraduationCap className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-text-main">
                          Inside the SkillSphere Workspace
                        </p>
                        <p className="text-xs text-text-secondary">
                          Inspect real platform tools before signing up
                        </p>
                      </div>
                    </div>
                    <Badge tone="blue">{currentTab.tag}</Badge>
                  </div>

                  <div
                    className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-border-subtle bg-surface-card p-1 sm:grid-cols-4"
                    role="tablist"
                    aria-label="Platform capabilities overview"
                  >
                    {WORKSPACE_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        id={`workspace-tab-${tab.id}`}
                        type="button"
                        role="tab"
                        aria-selected={activeWorkspaceTab === tab.id}
                        aria-controls={`workspace-panel-${tab.id}`}
                        onClick={() => setActiveWorkspaceTab(tab.id)}
                        className={cn(
                          "rounded-lg px-2.5 py-2 text-xs font-semibold transition",
                          activeWorkspaceTab === tab.id
                            ? "bg-brand-primary text-white shadow-xs"
                            : "text-text-secondary hover:bg-surface-muted hover:text-text-main",
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  id={`workspace-panel-${currentTab.id}`}
                  role="tabpanel"
                  aria-labelledby={`workspace-tab-${currentTab.id}`}
                  className="p-5 sm:p-6"
                >
                  <h2 className="text-lg font-bold text-text-main">{currentTab.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                    {currentTab.summary}
                  </p>

                  <ul className="mt-5 space-y-2.5 rounded-xl border border-border-subtle bg-surface-bg p-4">
                    {currentTab.highlights.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-xs leading-relaxed text-text-main sm:text-sm"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-text-secondary">
                      Start free anytime—no payment details required to begin
                    </span>
                    <LinkButton to={currentTab.actionTo} variant="outline" size="sm">
                      {currentTab.actionLabel}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </LinkButton>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </Container>
      </section>

      {/* How It Works Overview */}
      <section className="py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="How SkillSphere Works"
            eyebrowTone="blue"
            title="From choosing a course to earning verified mastery"
            description="Every workflow is structured step by step so learners focus on practice while educators maintain high academic standards."
            action={
              <LinkButton to="/how-it-works" variant="outline" size="sm">
                Full Walkthrough
              </LinkButton>
            }
          />

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step} className="h-full">
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-bold tracking-widest text-text-secondary">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold text-text-main">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Complete Feature Explanation: Learner & AI Learning Suite */}
      <section className="border-y border-border-subtle bg-surface-card py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Implemented Platform Features"
            eyebrowTone="violet"
            title="Practical AI assistance built around real courses and assessments"
            description="Understand what each SkillSphere capability actually does, how you interact with it, and how it accelerates real skill retention."
            action={
              <LinkButton to="/ai-hub" variant="primary" size="sm">
                Try AI Learning Hub
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            }
          />

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {LEARNER_AND_AI_FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} className="flex h-full flex-col">
                  <CardContent className="flex flex-1 flex-col">
                    <div
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${feature.tone}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-text-main">{feature.title}</h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-text-secondary">
                      {feature.description}
                    </p>
                    <p className="mt-4 border-t border-border-subtle pt-3 text-xs font-medium text-brand-primary">
                      {feature.usageHint}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Community, Educator Authoring, Approval & Certificates */}
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {COMMUNITY_AND_EDUCATOR_FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="h-full bg-surface-bg/70">
                  <CardContent className="flex items-start gap-4">
                    <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface-card text-brand-secondary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-text-main">{item.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                        {item.description}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Course Categories */}
      <section className="py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Subject Areas"
            eyebrowTone="teal"
            title="Browse disciplines built for practical career outcomes"
            description="Select a category to open the Course Discovery page filtered to relevant tracks."
            action={
              <LinkButton to="/courses" variant="outline" size="sm">
                View Live Catalog
              </LinkButton>
            }
          />

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {DEMO_CATEGORIES.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        </Container>
      </section>

      {/* Featured Catalog */}
      <section className="border-y border-border-subtle bg-surface-card py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow={liveCourses.length > 0 ? "Featured Courses" : "Sample Course Previews"}
            eyebrowTone="violet"
            title="Structured curricula across recorded and live formats"
            description={
              liveCourses.length > 0
                ? "Explore popular published courses available for immediate enrollment."
                : "Inspect sample course outlines below, or open Course Discovery to enroll in live published courses."
            }
            action={
              <LinkButton to="/courses" variant="primary" size="sm">
                Open Course Discovery
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            }
          />

          {liveCourses.length === 0 ? (
            <div className="mt-6">
              <DemoNoticeBanner />
            </div>
          ) : null}

          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {liveCourses.length > 0
              ? liveCourses.map((course) => <CatalogCourseCard key={course.id} course={course} />)
              : featuredCourses.map((course) => (
                  <CourseCard key={course.id} course={course} onPreview={setPreviewCourse} />
                ))}
          </div>
        </Container>
      </section>

      {/* Educator & Institutional Overview */}
      <section className="py-16 sm:py-20">
        <Container>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-7 sm:p-8">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                <Users className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-5 text-2xl font-bold text-text-main">
                Built for Independent Teachers
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
                Share recorded courses or host live cohorts from your existing account with zero
                upfront monthly studio fee. Teacher applicants submit credentials for separated
                administrator approval, retain ownership of their courses, and earn a{" "}
                {teacherSharePct}% share on paid course revenue.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <LinkButton to="/teach" variant="outline">
                  Explore Teaching Guide
                </LinkButton>
                <LinkButton to="/teacher-agreement" variant="ghost">
                  Read Revenue Terms
                </LinkButton>
              </div>
            </Card>

            <Card className="p-7 sm:p-8">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-5 text-2xl font-bold text-text-main">
                Designed for Institutions &amp; Teams
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
                Universities, coding academies, and engineering organizations can request bulk
                Learner Pro seats, assign faculty authors, deliver live cohort clinics, and rely on
                publicly verifiable completion certificates with strict data isolation.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <LinkButton to="/institutional" variant="outline">
                  Institutional Overview
                </LinkButton>
                <LinkButton to="/pricing?inquiry=institutional" variant="ghost">
                  Request Cohort Quote
                </LinkButton>
              </div>
            </Card>
          </div>
        </Container>
      </section>

      {/* Clean High-Contrast Final CTA */}
      <section className="pb-16 sm:pb-20">
        <Container>
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-8 text-white shadow-xl sm:p-12">
            <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-teal-300">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Free Community Tier · Sandbox Checkout Active
                </div>
                <h2 className="mt-4 text-2xl font-bold text-white sm:text-3xl">
                  Start learning free today—upgrade to Learner Pro only when you need deeper AI
                  power
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                  Create your free account to enroll in community courses, generate a starter AI
                  study roadmap, attend live open sessions, or review our ₹{proAnnualMonthly}–
                  {proMonthly}/month Learner Pro plan options.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <LinkButton to="/register" variant="light" size="lg">
                  Create Free Account
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
                <LinkButton to="/pricing" variant="outline-light" size="lg">
                  Compare Pricing
                </LinkButton>
                <Link
                  to="/faq"
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:text-white"
                >
                  <HelpCircle className="h-4 w-4" aria-hidden="true" />
                  Read FAQ
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <CoursePreviewModal course={previewCourse} onClose={() => setPreviewCourse(null)} />
    </>
  );
}
