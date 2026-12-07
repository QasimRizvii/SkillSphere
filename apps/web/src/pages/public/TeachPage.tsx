import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Globe,
  ShieldCheck,
  Video,
  Wallet,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { PageMeta } from "@/components/common/PageMeta";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

const EDUCATOR_BENEFITS = [
  {
    title: "Dual-Capability Unified Account",
    description:
      "Keep all your learner enrollments and certificates intact while unlocking the Course Studio and Live Classes tools once an administrator approves your educator application.",
    icon: Globe,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
  {
    title: "Self-Paced & Live Cohort Delivery",
    description:
      "Author multi-section recorded courses with free-preview lessons and server-graded quizzes, or schedule open and enrolled-only live sessions with automatic attendance tracking.",
    icon: Video,
    tone: "bg-brand-secondary/10 text-brand-secondary",
  },
  {
    title: "Zero Monthly Fee · 80 / 20 Revenue Split",
    description:
      "Publish free or paid courses with zero recurring educator fee. You keep 80% of net paid course revenue while SkillSphere retains a 20% platform commission.",
    icon: Wallet,
    tone: "bg-brand-accent/10 text-teal-700 dark:text-teal-300",
  },
  {
    title: "Credential Review & Content Governance",
    description:
      "Every instructor application and new course submission passes administrator moderation with audit trails, maintaining learner trust and preventing spam or copyright misuse.",
    icon: ShieldCheck,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
] as const;

export function TeachPage() {
  const user = useAuthStore((s) => s.user);
  return (
    <>
      <PageMeta
        title="For Teachers & Institutions"
        description="Learn how educators apply, build interactive courses with AI quiz tools, host live classes, and earn 80% net revenue on SkillSphere."
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Teachers & Institutions"
            eyebrowTone="teal"
            title="Teach globally with structured tools and verified trust"
            description="Apply from any verified learner account to publish courses, draft quizzes with AI, run live workshops, and track transparent 80/20 earnings."
          />

          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton
              to={user ? "/teach/apply" : "/register?role=teacher"}
              variant="primary"
              size="lg"
            >
              {user?.capabilities.teacher ? "Open Educator Studio" : "Apply to Teach"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </LinkButton>
            <LinkButton to="/teacher-agreement" variant="outline" size="lg">
              Read 80/20 Teacher Agreement
            </LinkButton>
            <LinkButton to="/pricing" variant="ghost" size="lg">
              Compare Plans
            </LinkButton>
          </div>
        </Container>
      </section>

      <section className="py-14 sm:py-20">
        <Container>
          <div className="grid gap-6 md:grid-cols-2">
            {EDUCATOR_BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="h-full">
                  <CardContent>
                    <div
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${item.tone}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-text-main">{item.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card className="mt-10 p-7 sm:p-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-secondary">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                  Institutions, Bootcamps &amp; Teams
                </div>
                <h2 className="mt-2 text-2xl font-bold text-text-main">
                  Scale cohort training with separated administrative governance
                </h2>
                <ul className="mt-4 space-y-2.5 text-sm text-text-secondary">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                      aria-hidden="true"
                    />
                    <span>
                      Verified educator rosters and moderated course quality across cohorts
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                      aria-hidden="true"
                    />
                    <span>Bulk Learner Pro AI quota seats and verifiable skill certificates</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Calendar
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary"
                      aria-hidden="true"
                    />
                    <span>Custom institutional quotes submitted directly via Pricing</span>
                  </li>
                </ul>
              </div>
              <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
                <LinkButton to="/institutional" variant="primary" size="lg">
                  Institutional Overview
                </LinkButton>
                <LinkButton to="/pricing?inquiry=institutional" variant="outline" size="lg">
                  Request Cohort Quote
                </LinkButton>
              </div>
            </div>
          </Card>
        </Container>
      </section>
    </>
  );
}
