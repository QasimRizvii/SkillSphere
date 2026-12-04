import type { ReactNode } from "react";
import { PageMeta } from "@/components/common/PageMeta";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

interface LegalDocumentLayoutProps {
  title: string;
  description: string;
  eyebrow: string;
  headline: string;
  summary: string;
  effectiveDate?: string;
  sections: readonly LegalSection[];
  footerCta?: ReactNode;
}

export function LegalDocumentLayout({
  title,
  description,
  eyebrow,
  headline,
  summary,
  effectiveDate = "Effective December 2026",
  sections,
  footerCta,
}: LegalDocumentLayoutProps) {
  return (
    <>
      <PageMeta title={title} description={description} />

      <section className="border-b border-border-subtle bg-surface-card py-12 sm:py-16">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow={eyebrow}
            eyebrowTone="violet"
            title={headline}
            description={summary}
          />
          <p className="mt-4 text-xs font-medium text-text-secondary">
            {effectiveDate} · Applies across SkillSphere AI web, API, and AI learning services
          </p>
        </Container>
      </section>

      <section className="py-10 sm:py-14">
        <Container className="space-y-6">
          {sections.map((section) => (
            <Card key={section.id} id={section.id}>
              <CardContent className="space-y-3">
                <h2 className="text-lg font-bold text-text-main">{section.heading}</h2>
                {section.paragraphs.map((paragraph, index) => (
                  <p key={index} className="text-sm leading-relaxed text-text-secondary">
                    {paragraph}
                  </p>
                ))}
                {section.bullets && section.bullets.length > 0 ? (
                  <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-text-secondary">
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                ) : null}
              </CardContent>
            </Card>
          ))}

          {footerCta ?? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface-card p-6">
              <div>
                <h2 className="text-sm font-bold text-text-main">Questions about this policy?</h2>
                <p className="mt-1 text-xs text-text-secondary">
                  Reach out to our trust, privacy, or compliance desk anytime.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <LinkButton to="/contact" variant="primary" size="sm">
                  Contact Support
                </LinkButton>
                <LinkButton to="/courses" variant="outline" size="sm">
                  Browse Courses
                </LinkButton>
              </div>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
