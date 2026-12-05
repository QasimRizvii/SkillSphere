import { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { EmptyState } from "@/components/common/StateFeedback";
import { Accordion } from "@/components/ui/Accordion";
import { Button, LinkButton } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { FAQ_ITEMS } from "@/data/faqs";
import { usePlatformStore } from "@/store/platformStore";
import type { FaqItem } from "@/types/app";
import { cn } from "@/utils/cn";

const FAQ_CATEGORIES: Array<"All" | FaqItem["category"]> = [
  "All",
  "General",
  "Learners",
  "AI Learning",
  "Teachers & Institutions",
  "Pricing",
];

export function FaqPage() {
  const cms = usePlatformStore((s) => s.cms);
  const [selectedCategory, setSelectedCategory] = useState<"All" | FaqItem["category"]>("All");
  const [query, setQuery] = useState("");

  const mergedFaqs = useMemo(() => {
    const existingQuestions = new Set(FAQ_ITEMS.map((item) => item.question.toLowerCase()));
    const cmsItems: FaqItem[] = (cms?.faqItems ?? [])
      .filter((item) => !existingQuestions.has(item.question.toLowerCase()))
      .map((item, idx) => ({
        id: `cms-faq-${idx}`,
        question: item.question,
        answer: item.answer,
        category: "General",
      }));
    return [...FAQ_ITEMS, ...cmsItems];
  }, [cms?.faqItems]);

  const filteredFaqs = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return mergedFaqs.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory) {
        return false;
      }
      if (!normalized) return true;
      return (
        item.question.toLowerCase().includes(normalized) ||
        item.answer.toLowerCase().includes(normalized)
      );
    });
  }, [mergedFaqs, selectedCategory, query]);

  return (
    <>
      <PageMeta
        title="Frequently Asked Questions"
        description="Answers to common questions about SkillSphere, free and paid courses, AI study tools, teaching, and pricing."
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Help & FAQ"
            eyebrowTone="blue"
            title="Frequently asked questions"
            description="Learn how SkillSphere works for learners, educators, and institutional partners."
          />

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Search frequently asked questions"
                placeholder="Search questions…"
                className="w-full rounded-lg border border-border-subtle bg-surface-bg py-2.5 pl-10 pr-3 text-sm text-text-main placeholder:text-text-secondary focus:border-brand-primary focus:bg-surface-card focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <LinkButton to="/contact" variant="outline" size="sm">
              Still have questions? Contact us
            </LinkButton>
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container className="max-w-4xl">
          <div
            className="mb-6 flex flex-wrap gap-2"
            role="group"
            aria-label="Filter FAQ by category"
          >
            {FAQ_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={selectedCategory === category}
                onClick={() => setSelectedCategory(category)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
                  selectedCategory === category
                    ? "border-brand-primary bg-brand-primary text-white"
                    : "border-border-subtle bg-surface-card text-text-secondary hover:border-brand-primary/40 hover:text-text-main",
                )}
              >
                {category}
              </button>
            ))}
          </div>

          {filteredFaqs.length === 0 ? (
            <EmptyState
              title="No matching questions found"
              description="Try another keyword or reset the FAQ filter."
              action={
                <Button
                  variant="primary"
                  onClick={() => {
                    setSelectedCategory("All");
                    setQuery("");
                  }}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reset FAQ Filters
                </Button>
              }
            />
          ) : (
            <Accordion
              items={filteredFaqs.map((item) => ({
                id: item.id,
                title: item.question,
                content: item.answer,
                meta: item.category,
              }))}
            />
          )}
        </Container>
      </section>
    </>
  );
}
