import { Building2, CheckCircle2, ShieldCheck, Users } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

const INSTITUTIONAL_PILLARS = [
  {
    title: "Bulk Learner Seats & Cohort Onboarding",
    description:
      "Provision Learner Pro AI tutoring, roadmaps, and structured courses across departments or engineering cohorts under one transparent quote.",
    icon: Users,
  },
  {
    title: "Verified Faculty Authoring",
    description:
      "Faculty and training leads retain unified accounts—publishing private or campus-wide interactive modules, quizzes, and live sessions.",
    icon: Building2,
  },
  {
    title: "Verifiable Certificates & Audit Trails",
    description:
      "Every completed course issues a tamper-resistant public verification ID so employers and registrars can confirm authentic achievement.",
    icon: ShieldCheck,
  },
] as const;

export function InstitutionalPage() {
  return (
    <>
      <PageMeta
        title="Institutional & Campus Onboarding"
        description="Bring SkillSphere AI to universities, coding academies, and enterprise L&D teams with bulk seats, AI study tools, and verified completion certificates."
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Institutional & Campus Plans"
            eyebrowTone="teal"
            title="Empower entire campuses and cohorts with structured AI learning"
            description="Partner with SkillSphere AI for bulk Learner Pro seats, educator-led cohorts, live classrooms, and verifiable skill credentials."
          />

          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton to="/pricing" variant="primary">
              Request Institutional Quote on Pricing
            </LinkButton>
            <LinkButton to="/contact" variant="outline">
              Talk to Partnerships
            </LinkButton>
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container className="space-y-8">
          <div className="grid gap-6 md:grid-cols-3">
            {INSTITUTIONAL_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Card key={pillar.title}>
                  <CardContent className="space-y-3">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h2 className="text-lg font-bold text-text-main">{pillar.title}</h2>
                    <p className="text-sm leading-relaxed text-text-secondary">
                      {pillar.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardContent className="space-y-4">
              <h2 className="text-lg font-bold text-text-main">
                What is included in Campus & Team deployments?
              </h2>
              <ul className="grid gap-2.5 text-sm text-text-secondary sm:grid-cols-2">
                {[
                  "Centralized institutional inquiry & tailored seat volume quoting",
                  "Higher daily Learner Pro AI tutor, roadmap, and topic explainer caps",
                  "Verified educator studio onboarding with zero per-author fees",
                  "Real-time live cohort classes, Q&A discussions, and peer messaging",
                  "Server-validated quizzes & public certificate verification URLs",
                  "Strict tenant & privacy isolation—zero personal data sent to external LLMs",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </Container>
      </section>
    </>
  );
}
