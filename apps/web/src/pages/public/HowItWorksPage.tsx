import { useState } from "react";
import {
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
    subheading: "Move smoothly from skill discovery to guided practice and verified completion.",
    steps: [
      {
        step: "Step 1",
        title: "Discover Free & Paid Courses",
        description:
          "Filter by topic, difficulty, and recorded or live cohort delivery to find the right fit.",
        icon: Compass,
      },
      {
        step: "Step 2",
        title: "Generate a Personalized AI Roadmap",
        description:
          "Map your weekly schedule and goals into clear sequential milestones (launches in AI milestones).",
        icon: Bot,
      },
      {
        step: "Step 3",
        title: "Learn Through Video, Live Classes & Quizzes",
        description:
          "Combine self-paced lessons with interactive instructor sessions and adaptive comprehension checks.",
        icon: Video,
      },
      {
        step: "Step 4",
        title: "Track Progress & Earn Certificates",
        description:
          "Monitor completion across courses, review feedback, and showcase verified certificates.",
        icon: Award,
      },
    ],
  },
  educator: {
    heading: "Teacher & Institution Journey",
    subheading: "Share knowledge globally with transparent review and modern teaching tools.",
    steps: [
      {
        step: "Step 1",
        title: "Apply from Your Existing Account",
        description:
          "Use your SkillSphere AI account to submit teaching credentials for separated admin review.",
        icon: ClipboardCheck,
      },
      {
        step: "Step 2",
        title: "Structure Courses & Live Sessions",
        description:
          "Organize recorded modules, attach assessments, and publish live class availability.",
        icon: BookOpen,
      },
      {
        step: "Step 3",
        title: "Host Live Classes & Mentor Learners",
        description:
          "Connect with students across time zones through scheduled bookings and cohort discussions.",
        icon: CalendarClock,
      },
      {
        step: "Step 4",
        title: "Measure Outcomes & Receive Payouts",
        description:
          "Track learner engagement, reviews, and transparent payout summaries on paid offerings.",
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
        title="How SkillSphere AI Works"
        description="Explore the step-by-step experience for learners, independent teachers, and educational institutions on SkillSphere AI."
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Platform Workflow"
            eyebrowTone="blue"
            title="How SkillSphere AI connects learning and teaching"
            description="Switch between the learner and educator views below to inspect how the platform supports every stage of skill growth."
          />

          <div
            className="mt-8 grid w-full max-w-md grid-cols-2 rounded-xl border border-border-subtle bg-surface-bg p-1 sm:inline-flex sm:w-auto sm:max-w-none"
            role="tablist"
            aria-label="Choose journey track"
          >
            <button
              type="button"
              role="tab"
              aria-selected={track === "learner"}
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
              type="button"
              role="tab"
              aria-selected={track === "educator"}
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

      <section className="py-14 sm:py-20">
        <Container>
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-text-main">{active.heading}</h2>
            <p className="mt-1.5 text-sm text-text-secondary">{active.subheading}</p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {active.steps.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title}>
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
            <div>
              <h3 className="text-lg font-bold text-text-main">Ready to explore the catalog?</h3>
              <p className="mt-1 text-sm text-text-secondary">
                Inspect sample courses, categories, and freemium pricing plans in this M1 preview.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <LinkButton to="/courses" variant="primary">
                Explore Demo Courses
              </LinkButton>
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
