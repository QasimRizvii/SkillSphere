import { useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  GraduationCap,
  LineChart,
  Video,
} from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { cn } from "@/utils/cn";

type AudienceTrack = "learner" | "educator";

const TRACK_CONTENT = {
  learner: {
    heading: "Learner Journey",
    subheading: "Every step from discovering courses to earning publicly verifiable certificates.",
    steps: [
      {
        step: "Step 1",
        title: "Discover Free & Paid Courses",
        description:
          "Search and filter courses by category, difficulty level, language, or price. Preview sample lessons before enrolling, and start any free published course immediately.",
        icon: Compass,
      },
      {
        step: "Step 2",
        title: "Generate a Personalized AI Roadmap",
        description:
          "Open the AI Learning Hub, enter your target role, skill level, and weekly study hours, and receive an organized multi-step roadmap paired with study schedule blocks.",
        icon: Bot,
      },
      {
        step: "Step 3",
        title: "Study Videos, Live Classes & Graded Quizzes",
        description:
          "Follow lessons at your own pace, ask syllabus-grounded questions to the AI Tutor, join scheduled live classes, and validate mastery with server-checked quizzes and explanations.",
        icon: Video,
      },
      {
        step: "Step 4",
        title: "Track Analytics & Earn Verifiable Certificates",
        description:
          "Review completion percentages, skill-gap readiness, and quiz averages in one dashboard. Finish required coursework and assessments to receive a public verification certificate.",
        icon: Award,
      },
    ],
  },
  educator: {
    heading: "Teacher & Institution Journey",
    subheading:
      "From applying with your existing learner account to publishing courses, running live classes, and tracking earnings.",
    steps: [
      {
        step: "Step 1",
        title: "Apply from Your Verified Account",
        description:
          "Verify your email address, complete your educator profile, and upload supporting credentials privately on /teach/apply for isolated administrator review.",
        icon: ClipboardCheck,
      },
      {
        step: "Step 2",
        title: "Author Curricula & AI-Assisted Quizzes",
        description:
          "Use the Course Studio to structure sections, flag free-preview lessons, draft quizzes manually or with AI assistance, set pricing, and submit for quality moderation.",
        icon: BookOpen,
      },
      {
        step: "Step 3",
        title: "Host Live Sessions & Answer Doubts",
        description:
          "Schedule open or enrolled-only live classes from the Teacher Dashboard, mark sessions live when teaching begins, and answer student Q&A threads inside lessons.",
        icon: CalendarClock,
      },
      {
        step: "Step 4",
        title: "Monitor Engagement & 80/20 Payout Ledger",
        description:
          "View enrollment progress and quiz averages per course alongside transparent gross revenue, 20% platform fees, net 80% teacher earnings, and payout history.",
        icon: LineChart,
      },
    ],
  },
} as const;

export function HowItWorksPage() {
  const [track, setTrack] = useState<AudienceTrack>("learner");
  const active = TRACK_CONTENT[track];

  return (
    <>
      <PageMeta
        title="How SkillSphere Works"
        description="Explore the step-by-step workflow for learners, verified teachers, and institutions across SkillSphere."
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Platform Workflow"
            eyebrowTone="blue"
            title="How SkillSphere connects learning and teaching"
            description="Switch between the learner and educator views below to see exactly how accounts, AI study tools, live classes, and verified credentials work together."
          />

          <div
            className="mt-8 grid w-full max-w-md grid-cols-2 rounded-xl border border-border-subtle bg-surface-bg p-1 sm:inline-flex sm:w-auto sm:max-w-none"
            role="tablist"
            aria-label="Choose journey track"
          >
            <button
              id="howitworks-tab-learner"
              type="button"
              role="tab"
              aria-selected={track === "learner"}
              aria-controls="howitworks-panel"
              onClick={() => setTrack("learner")}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition sm:gap-2 sm:px-4 sm:text-sm",
                track === "learner"
                  ? "bg-brand-primary text-white shadow-xs"
                  : "text-text-secondary hover:text-text-main",
              )}
            >
              <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
              For Learners
            </button>
            <button
              id="howitworks-tab-educator"
              type="button"
              role="tab"
              aria-selected={track === "educator"}
              aria-controls="howitworks-panel"
              onClick={() => setTrack("educator")}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition sm:gap-2 sm:px-4 sm:text-sm",
                track === "educator"
                  ? "bg-brand-primary text-white shadow-xs"
                  : "text-text-secondary hover:text-text-main",
              )}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">For Teachers</span>
              <span className="hidden sm:inline">For Teachers &amp; Institutions</span>
            </button>
          </div>
        </Container>
      </section>

      <section
        id="howitworks-panel"
        role="tabpanel"
        aria-labelledby={track === "learner" ? "howitworks-tab-learner" : "howitworks-tab-educator"}
        className="py-14 sm:py-20"
      >
        <Container>
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-text-main">{active.heading}</h2>
            <p className="mt-1.5 text-sm text-text-secondary">{active.subheading}</p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {active.steps.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="h-full">
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-bold uppercase tracking-wider text-brand-secondary">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-text-main">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface-card p-6 sm:p-8">
            <div className="max-w-xl">
              <h3 className="text-lg font-bold text-text-main">Ready to try SkillSphere?</h3>
              <p className="mt-1 text-sm text-text-secondary">
                Create a free learner account to enroll in community courses and use daily AI study
                tools, or inspect our transparent plans (checkout currently runs in sandbox mode).
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {track === "educator" ? (
                <LinkButton to="/teach" variant="primary">
                  Start Teaching
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
              ) : (
                <LinkButton to="/courses" variant="primary">
                  Browse Live Courses
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
              )}
              <LinkButton to="/pricing" variant="outline">
                View Pricing
              </LinkButton>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
