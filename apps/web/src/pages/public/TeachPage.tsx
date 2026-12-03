import { Building2, Calendar, CheckCircle2, Globe, ShieldCheck, Video, Wallet } from "lucide-react";
import { DemoNoticeBanner } from "@/components/common/DemoNoticeBanner";
import { PageMeta } from "@/components/common/PageMeta";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

const EDUCATOR_BENEFITS = [
  {
    title: "Dual-Capability Unified Account",
    description:
      "Learn new disciplines and publish your own teaching under a single account once approved.",
    icon: Globe,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
  {
    title: "Recorded & Live Cohort Delivery",
    description:
      "Publish evergreen video modules or schedule interactive live classes and 1:1 mentoring.",
    icon: Video,
    tone: "bg-brand-secondary/10 text-brand-secondary",
  },
  {
    title: "Zero Monthly Studio Fee",
    description:
      "Publish free community courses or monetize paid enrollments with transparent payout tracking.",
    icon: Wallet,
    tone: "bg-brand-accent/10 text-teal-700",
  },
  {
    title: "Quality Review & Trust",
    description:
      "Every teacher application undergoes separated admin verification to protect learner confidence.",
    icon: ShieldCheck,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
] as const;

export function TeachPage() {
  return (
    <>
      <PageMeta
        title="For Teachers & Institutions"
        description="Discover how educators, mentors, and institutions teach global learners on SkillSphere AI."
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Teachers & Institutions"
            eyebrowTone="teal"
            title="Teach globally with structured tools and verified trust"
            description="Reach learners worldwide through recorded courses and live classes—backed by transparent payouts and institutional cohort options."
          />

          <div className="mt-6">
            <DemoNoticeBanner message="M1 Preview Notice: Teacher applications and admin approval workflows launch in upcoming milestones. Explore our educator model or contact us for early partnerships." />
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton to="/contact" variant="primary">
              Express Educator Interest
            </LinkButton>
            <LinkButton to="/pricing" variant="outline">
              Review Educator Pricing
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
                <Card key={item.title}>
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

          <Card className="mt-10 p-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-secondary">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                  Institutions, Bootcamps & Teams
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
                    <span>Curated instructor rosters and structured cohort schedules</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                      aria-hidden="true"
                    />
                    <span>Seat provisioning and completion tracking across departments</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Calendar
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary"
                      aria-hidden="true"
                    />
                    <span>Dedicated onboarding support for universities and academies</span>
                  </li>
                </ul>
              </div>
              <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
                <LinkButton to="/contact" variant="primary" size="lg">
                  Contact Partnerships
                </LinkButton>
              </div>
            </div>
          </Card>
        </Container>
      </section>
    </>
  );
}
