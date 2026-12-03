import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Building2,
  CheckCircle2,
  Compass,
  GraduationCap,
  Layers,
  MessageSquareText,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { DemoNoticeBanner } from "@/components/common/DemoNoticeBanner";
import { PageMeta } from "@/components/common/PageMeta";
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
import type { DemoCourse } from "@/types/app";

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Explore Free & Paid Courses",
    description:
      "Browse recorded courses and live classes across technical, creative, and leadership disciplines.",
    icon: Compass,
  },
  {
    step: "02",
    title: "Follow an AI Roadmap",
    description:
      "Turn career goals into a structured weekly plan tailored to your current experience level.",
    icon: RouteIcon,
  },
  {
    step: "03",
    title: "Practice with Guidance",
    description:
      "Reinforce concepts through interactive quizzes, live teacher sessions, and contextual AI tutoring.",
    icon: Bot,
  },
  {
    step: "04",
    title: "Track Mastery & Grow",
    description:
      "Build verifiable portfolios, earn completion certificates, or apply to teach your own expertise.",
    icon: Award,
  },
] as const;

const AI_CAPABILITIES = [
  {
    title: "Personalized Learning Roadmaps",
    description:
      "Structured milestone sequences adapting to your target role, pace, and prior knowledge.",
    icon: RouteIcon,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
  {
    title: "Conversational AI Tutor",
    description:
      "Ask clarifying questions, inspect worked examples, and get step-by-step explanations anytime.",
    icon: MessageSquareText,
    tone: "bg-brand-secondary/10 text-brand-secondary",
  },
  {
    title: "AI-Generated Quizzes",
    description:
      "Check comprehension immediately with adaptive knowledge checks aligned to lesson objectives.",
    icon: Sparkles,
    tone: "bg-brand-accent/10 text-teal-700",
  },
  {
    title: "Smart Course & Teacher Matching",
    description:
      "Surface relevant courses and live mentors matched to your skill gaps and learning format.",
    icon: Layers,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
] as const;

export function LandingPage() {
  const [previewCourse, setPreviewCourse] = useState<DemoCourse | null>(null);
  const featuredCourses = DEMO_COURSES.filter((course) => course.featured).slice(0, 3);

  return (
    <>
      <PageMeta
        title="Learn Anything. Teach Everything. Grow Everywhere."
        description="SkillSphere AI is a global AI-powered learning and teaching platform combining recorded courses, live classes, and personalized skill progression."
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-border-subtle bg-surface-card">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-gradient-to-b from-brand-primary/8 via-brand-secondary/5 to-transparent"
        />
        <Container className="relative py-16 sm:py-20 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="animate-fade-up lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="violet">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Global AI Learning & Teaching Platform
                </Badge>
                <Badge tone="teal">Freemium · Demo Catalog</Badge>
              </div>

              <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-text-main sm:text-5xl lg:text-6xl">
                {BRAND.name}
                <span className="mt-2 block bg-gradient-to-r from-brand-primary via-brand-secondary to-brand-accent bg-clip-text text-2xl font-bold text-transparent sm:text-3xl lg:text-4xl">
                  {BRAND.tagline}
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-text-secondary sm:text-lg">
                Master practical skills through free and paid recorded courses, interactive live
                classes with vetted educators, and intelligent study tools—designed for learners,
                teachers, and institutions worldwide.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <LinkButton to="/courses" variant="primary" size="lg">
                  Explore Demo Courses
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
                <LinkButton to="/how-it-works" variant="outline" size="lg">
                  How It Works
                </LinkButton>
                <LinkButton to="/pricing" variant="outline" size="lg">
                  View Pricing
                </LinkButton>
              </div>

              <dl className="mt-10 grid grid-cols-3 gap-3 border-t border-border-subtle pt-8 sm:max-w-lg sm:gap-4">
                <div>
                  <dt className="text-xs font-medium text-text-secondary">Demo Categories</dt>
                  <dd className="mt-1 text-xl font-bold text-text-main sm:text-2xl">
                    {DEMO_CATEGORIES.length}+
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-text-secondary">Course Formats</dt>
                  <dd className="mt-1 whitespace-nowrap text-lg font-bold text-text-main sm:text-2xl">
                    Live &amp; Async
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-text-secondary">Entry Access</dt>
                  <dd className="mt-1 text-xl font-bold text-brand-accent sm:text-2xl">
                    Free Tier
                  </dd>
                </div>
              </dl>
            </div>

            <div className="animate-fade-up-delay lg:col-span-5">
              <Card className="border-brand-primary/20 bg-surface-card/95 p-6 shadow-lg sm:p-7">
                <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary text-white">
                      <GraduationCap className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-text-main">Unified Skill Workspace</p>
                      <p className="text-xs text-text-secondary">Platform Experience Preview</p>
                    </div>
                  </div>
                  <Badge tone="blue">M1 Preview</Badge>
                </div>

                <div className="mt-5 space-y-3.5">
                  <div className="rounded-xl border border-border-subtle bg-surface-bg p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-brand-primary">
                      <span>AI Learning Roadmap</span>
                      <span>Planned Feature</span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-text-main">
                      Full-Stack AI Engineer · 6-Week Guided Path
                    </p>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-border-subtle">
                      <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-brand-primary to-brand-accent" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-border-subtle bg-surface-bg p-3.5">
                      <Video className="h-4 w-4 text-brand-secondary" aria-hidden="true" />
                      <p className="mt-2 text-xs font-semibold text-text-main">Live Classes</p>
                      <p className="mt-0.5 text-[11px] text-text-secondary">
                        Interactive cohorts & 1:1 mentoring
                      </p>
                    </div>
                    <div className="rounded-xl border border-border-subtle bg-surface-bg p-3.5">
                      <BookOpen className="h-4 w-4 text-brand-accent" aria-hidden="true" />
                      <p className="mt-2 text-xs font-semibold text-text-main">Recorded Tracks</p>
                      <p className="mt-0.5 text-[11px] text-text-secondary">
                        Free & paid self-paced modules
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-brand-accent/25 bg-brand-accent/5 px-4 py-3 text-xs">
                    <span className="font-medium text-text-main">
                      One account for learning & teaching
                    </span>
                    <Link to="/about" className="font-semibold text-brand-primary hover:underline">
                      Learn how
                    </Link>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </Container>
      </section>

      {/* How It Works Preview */}
      <section className="py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="How SkillSphere AI Works"
            eyebrowTone="blue"
            title="A clear path from curiosity to verifiable mastery"
            description="Built to guide learners through structured discovery while empowering educators to teach globally."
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

      {/* Category Browsing Section */}
      <section className="border-y border-border-subtle bg-surface-card py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Course Categories"
            eyebrowTone="teal"
            title="Explore disciplines built for modern careers"
            description="Select any category below to filter the interactive demo catalog."
            action={
              <LinkButton to="/courses" variant="outline" size="sm">
                Browse All Courses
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

      {/* Featured Demo Courses */}
      <section className="py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Featured Demo Catalog"
            eyebrowTone="violet"
            title="High-clarity courses across recorded and live formats"
            description="Preview course structures, lesson counts, and skill tags from our curated sample catalog."
            action={
              <LinkButton to="/courses" variant="primary" size="sm">
                Open Course Discovery
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            }
          />

          <div className="mt-6">
            <DemoNoticeBanner />
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featuredCourses.map((course) => (
              <CourseCard key={course.id} course={course} onPreview={setPreviewCourse} />
            ))}
          </div>
        </Container>
      </section>

      {/* AI-Powered Learning Introduction */}
      <section className="border-y border-border-subtle bg-surface-card py-16 sm:py-20">
        <Container>
          <div className="grid items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHeading
                eyebrow="AI-Powered Learning"
                eyebrowTone="violet"
                title="Intelligent study tools designed around human instruction"
                description="SkillSphere AI pairs verified educators with dedicated AI services for personalized planning, practice, and feedback—without replacing human mentorship."
              />
              <ul className="mt-6 space-y-3 text-sm text-text-secondary">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                    aria-hidden="true"
                  />
                  <span>Grounded in structured course curricula and clear learning goals</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                    aria-hidden="true"
                  />
                  <span>
                    Dedicated Python FastAPI microservice architecture ready for M3+ rollout
                  </span>
                </li>
              </ul>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
              {AI_CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <Card key={cap.title} className="h-full">
                    <CardContent>
                      <div
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${cap.tone}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-4 text-base font-bold text-text-main">{cap.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                        {cap.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </Container>
      </section>

      {/* Teacher & Institution Introduction */}
      <section className="py-16 sm:py-20">
        <Container>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-8">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                <Users className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-5 text-2xl font-bold text-text-main">
                Built for Independent Teachers
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
                Share recorded courses or host live cohorts from one unified account. Our upcoming
                teacher application and admin review process safeguards quality and learner trust.
              </p>
              <div className="mt-6">
                <LinkButton to="/teach" variant="outline">
                  Explore Teaching on SkillSphere
                </LinkButton>
              </div>
            </Card>

            <Card className="p-8">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-5 text-2xl font-bold text-text-main">
                Ready for Institutions & Teams
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
                Universities, bootcamps, and engineering organizations can structure cohort tracks
                with separated governance, verified rosters, and clear progress visibility.
              </p>
              <div className="mt-6">
                <LinkButton to="/contact" variant="outline">
                  Partner with Us
                </LinkButton>
              </div>
            </Card>
          </div>
        </Container>
      </section>

      {/* Freemium Pricing & Final CTA */}
      <section className="pb-16 sm:pb-20">
        <Container>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand-primary via-brand-secondary to-brand-accent p-8 text-white shadow-lg sm:p-12">
            <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Accessible Freemium Model
                </div>
                <h2 className="mt-4 text-2xl font-bold sm:text-3xl">
                  Start free as a learner, upgrade when you need full AI power
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-white/90 sm:text-base">
                  Explore free community courses with zero commitment, compare Learner Pro plans, or
                  reach out to our team for institutional partnerships.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <LinkButton
                  to="/pricing"
                  variant="outline"
                  size="lg"
                  className="border-white bg-white text-brand-primary hover:bg-white/95"
                >
                  View Pricing Plans
                </LinkButton>
                <LinkButton
                  to="/faq"
                  variant="ghost"
                  size="lg"
                  className="border border-white/35 text-white hover:bg-white/15 hover:text-white"
                >
                  Read FAQ
                </LinkButton>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <CoursePreviewModal course={previewCourse} onClose={() => setPreviewCourse(null)} />
    </>
  );
}
