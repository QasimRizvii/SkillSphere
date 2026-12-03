import { Compass, Globe2, Layers, ShieldCheck, Sparkles, Users } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { BRAND } from "@/constants/brand";

const MISSION_PRINCIPLES = [
  {
    title: "Learn Anything, Anywhere",
    description:
      "Accessible web-first experiences with clear typography, low-friction free courses, and structured study roadmaps.",
    icon: Globe2,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
  {
    title: "Unified Learner & Teacher Identity",
    description:
      "Continuous growth means today's learner can become tomorrow's verified mentor using one cohesive account.",
    icon: Users,
    tone: "bg-brand-secondary/10 text-brand-secondary",
  },
  {
    title: "Separated Administrative Governance",
    description:
      "Teacher approvals, moderation, and platform oversight remain isolated from public roles with transparent auditability.",
    icon: ShieldCheck,
    tone: "bg-brand-accent/10 text-teal-700",
  },
  {
    title: "Human Educators + Practical AI",
    description:
      "AI accelerates planning, tutoring, and practice—while real teachers bring craft, nuance, and live mentorship.",
    icon: Sparkles,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
] as const;

export function AboutPage() {
  return (
    <>
      <PageMeta
        title="About SkillSphere AI"
        description="Learn about SkillSphere AI's mission to connect global learners, verified educators, and institutions through human instruction and practical AI."
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="About SkillSphere AI"
            eyebrowTone="violet"
            title="Building a global home for structured learning and teaching"
            description={`${BRAND.name} (“${BRAND.tagline}”) is designed to remove geographic and format barriers between motivated learners and great educators.`}
          />

          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton to="/courses" variant="primary">
              Explore Demo Courses
            </LinkButton>
            <LinkButton to="/teach" variant="outline">
              For Teachers & Institutions
            </LinkButton>
          </div>
        </Container>
      </section>

      <section className="py-14 sm:py-20">
        <Container>
          <div className="grid gap-6 md:grid-cols-2">
            {MISSION_PRINCIPLES.map((principle) => {
              const Icon = principle.icon;
              return (
                <Card key={principle.title}>
                  <CardContent>
                    <div
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${principle.tone}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-text-main">{principle.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                      {principle.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card className="mt-10 p-8">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-secondary">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  Platform Architecture & Rollout
                </div>
                <h2 className="mt-2 text-2xl font-bold text-text-main">
                  Designed for reliability from day one
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
                  SkillSphere AI is being built milestone by milestone—starting with a type-safe
                  monorepo foundation (M0) and this public design system & demo catalog (M1),
                  followed by accounts, courses, live classes, payments, and AI services in
                  subsequent releases.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
                <LinkButton to="/how-it-works" variant="outline">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  How It Works
                </LinkButton>
                <LinkButton to="/contact" variant="primary">
                  Contact Team
                </LinkButton>
              </div>
            </div>
          </Card>
        </Container>
      </section>
    </>
  );
}
