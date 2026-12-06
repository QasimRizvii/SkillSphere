import { Compass, Globe2, Layers, ShieldCheck, Sparkles, Users } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { BRAND } from "@/constants/brand";
import { usePlatformStore } from "@/store/platformStore";

const MISSION_PRINCIPLES = [
  {
    title: "Learn Anything, Anywhere",
    description:
      "Accessible web-first courses combining free starter access, structured modules, weekly AI roadmaps, and mobile-friendly progress syncing.",
    icon: Globe2,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
  {
    title: "Unified Learner & Teacher Identity",
    description:
      "Every user starts as a learner and can apply from the same account to publish courses, keeping completed enrollments and certificates intact.",
    icon: Users,
    tone: "bg-brand-secondary/10 text-brand-secondary",
  },
  {
    title: "Separated Administrative Governance",
    description:
      "Teacher credential approvals, course moderation, content reports, and refund/payout ledgers remain strictly isolated behind admin review controls.",
    icon: ShieldCheck,
    tone: "bg-brand-accent/10 text-teal-700",
  },
  {
    title: "Human Educators + Grounded AI",
    description:
      "AI accelerates roadmaps, syllabus-grounded doubt solving, and quiz practice—while human instructors deliver deep expertise, live mentoring, and community Q&A.",
    icon: Sparkles,
    tone: "bg-brand-primary/10 text-brand-primary",
  },
] as const;

export function AboutPage() {
  const settings = usePlatformStore((s) => s.settings);
  const cms = usePlatformStore((s) => s.cms);
  const siteName = settings?.siteName || BRAND.name;
  const tagline = settings?.tagline || BRAND.tagline;
  const heading =
    cms?.aboutHeading || "Building a global home for structured learning and teaching";
  const mission =
    cms?.aboutMission ||
    `${siteName} (“${tagline}”) removes barriers between motivated learners and vetted educators through transparent workflows and practical AI guidance.`;
  const highlights = cms?.aboutHighlights ?? [];

  return (
    <>
      <PageMeta
        title={`About ${siteName}`}
        description={`Learn about ${siteName}'s mission to connect global learners, verified educators, and institutions through human instruction and grounded AI tools.`}
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow={`About ${siteName}`}
            eyebrowTone="violet"
            title={heading}
            description={mission}
          />

          {highlights.length > 0 ? (
            <ul className="mt-6 grid gap-2 text-sm text-text-secondary sm:grid-cols-2">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="rounded-xl border border-border-subtle bg-surface-bg px-3.5 py-2.5"
                >
                  {item}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton to="/courses" variant="primary">
              Browse Courses
            </LinkButton>
            <LinkButton to="/teach" variant="outline">
              For Teachers &amp; Institutions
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
                <Card key={principle.title} className="h-full">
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

          <Card className="mt-10 p-7 sm:p-8">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-secondary">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  Platform Architecture &amp; Security Design
                </div>
                <h2 className="mt-2 text-2xl font-bold text-text-main">
                  Built on isolated services and server-authoritative trust
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
                  SkillSphere separates the React frontend, Express + Socket.IO API, and Python
                  FastAPI AI microservice so personal credentials and payment keys never touch the
                  browser. Quiz grading, certificate verification, usage quotas, and sandbox payment
                  webhooks are validated strictly on the backend.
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
