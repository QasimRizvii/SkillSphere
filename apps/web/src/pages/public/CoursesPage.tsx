import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Filter, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { DemoNoticeBanner } from "@/components/common/DemoNoticeBanner";
import { PageMeta } from "@/components/common/PageMeta";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateFeedback";
import { CourseCard } from "@/components/courses/CourseCard";
import { CoursePreviewModal } from "@/components/courses/CoursePreviewModal";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { DEMO_CATEGORIES } from "@/data/categories";
import { DEMO_COURSES } from "@/data/courses";
import type { CourseFormat, CourseLevel, DemoCourse } from "@/types/app";
import { cn } from "@/utils/cn";

type PriceFilter = "all" | "free" | "paid";
type SortOption = "featured" | "rating" | "price-asc" | "duration-asc";
type CatalogViewMode = "ready" | "loading" | "error";

export function CoursesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get("category") ?? "all";
  const initialPrice = searchParams.get("price") === "free" ? "free" : "all";

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedLevel, setSelectedLevel] = useState<"all" | CourseLevel>("all");
  const [selectedFormat, setSelectedFormat] = useState<"all" | CourseFormat>("all");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>(initialPrice);
  const [sortBy, setSortBy] = useState<SortOption>("featured");
  const [viewMode, setViewMode] = useState<CatalogViewMode>("ready");
  const [previewCourse, setPreviewCourse] = useState<DemoCourse | null>(null);

  const handleCategoryChange = (slug: string) => {
    setSelectedCategory(slug);
    const nextParams = new URLSearchParams(searchParams);
    if (slug === "all") {
      nextParams.delete("category");
    } else {
      nextParams.set("category", slug);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const resetAllFilters = () => {
    setSearchQuery("");
    setSelectedCategory("all");
    setSelectedLevel("all");
    setSelectedFormat("all");
    setPriceFilter("all");
    setSortBy("featured");
    setSearchParams({}, { replace: true });
  };

  const filteredCourses = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const matches = DEMO_COURSES.filter((course) => {
      if (selectedCategory !== "all" && course.categorySlug !== selectedCategory) {
        return false;
      }
      if (selectedLevel !== "all" && course.level !== selectedLevel) {
        return false;
      }
      if (selectedFormat !== "all" && course.format !== selectedFormat) {
        return false;
      }
      if (priceFilter === "free" && course.priceUsd !== 0) {
        return false;
      }
      if (priceFilter === "paid" && course.priceUsd === 0) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      const haystack = [
        course.title,
        course.subtitle,
        course.categoryName,
        course.instructorName,
        ...course.tags,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });

    return [...matches].sort((a, b) => {
      switch (sortBy) {
        case "rating":
          return b.rating - a.rating || b.reviewsCount - a.reviewsCount;
        case "price-asc":
          return a.priceUsd - b.priceUsd;
        case "duration-asc":
          return a.durationHours - b.durationHours;
        case "featured":
        default:
          return Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || b.rating - a.rating;
      }
    });
  }, [searchQuery, selectedCategory, selectedLevel, selectedFormat, priceFilter, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedCategory !== "all" ||
    selectedLevel !== "all" ||
    selectedFormat !== "all" ||
    priceFilter !== "all";

  return (
    <>
      <PageMeta
        title="Course Discovery & Demo Catalog"
        description="Browse SkillSphere AI demo courses by category, difficulty level, recorded or live format, and free vs. paid pricing."
      />

      <section className="border-b border-border-subtle bg-surface-card py-12 sm:py-16">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Course Discovery"
            eyebrowTone="violet"
            title="Discover courses built for real-world mastery"
            description="Search and filter our curated M1 demo catalog across self-paced recorded tracks, live instructor cohorts, and free community courses."
          />
          <div className="mt-6">
            <DemoNoticeBanner />
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-12">
        <Container>
          {/* Category Pills */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter by category"
          >
            <button
              type="button"
              onClick={() => handleCategoryChange("all")}
              aria-pressed={selectedCategory === "all"}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
                selectedCategory === "all"
                  ? "border-brand-primary bg-brand-primary text-white"
                  : "border-border-subtle bg-surface-card text-text-secondary hover:border-brand-primary/40 hover:text-text-main",
              )}
            >
              All Categories ({DEMO_COURSES.length})
            </button>
            {DEMO_CATEGORIES.map((category) => {
              const active = selectedCategory === category.slug;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => handleCategoryChange(category.slug)}
                  aria-pressed={active}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
                    active
                      ? "border-brand-primary bg-brand-primary text-white"
                      : "border-border-subtle bg-surface-card text-text-secondary hover:border-brand-primary/40 hover:text-text-main",
                  )}
                >
                  {category.name}
                </button>
              );
            })}
          </div>

          {/* Search & Attribute Filters */}
          <div className="mt-6 grid gap-3 rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                aria-label="Search courses"
                placeholder="Search title, skill, or instructor…"
                className="w-full rounded-lg border border-border-subtle bg-surface-bg py-2.5 pl-10 pr-3 text-sm text-text-main placeholder:text-text-secondary focus:border-brand-primary focus:bg-surface-card focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by difficulty level"
                value={selectedLevel}
                onChange={(event) => setSelectedLevel(event.target.value as "all" | CourseLevel)}
                className="w-full rounded-lg border border-border-subtle bg-surface-bg px-3 py-2.5 text-sm text-text-main focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              >
                <option value="all">All Levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by delivery format"
                value={selectedFormat}
                onChange={(event) => setSelectedFormat(event.target.value as "all" | CourseFormat)}
                className="w-full rounded-lg border border-border-subtle bg-surface-bg px-3 py-2.5 text-sm text-text-main focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              >
                <option value="all">All Formats</option>
                <option value="Recorded">Recorded</option>
                <option value="Live Cohort">Live Cohort</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by pricing"
                value={priceFilter}
                onChange={(event) => setPriceFilter(event.target.value as PriceFilter)}
                className="w-full rounded-lg border border-border-subtle bg-surface-bg px-3 py-2.5 text-sm text-text-main focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              >
                <option value="all">Free & Paid</option>
                <option value="free">Free Only</option>
                <option value="paid">Paid Only</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Sort courses"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as SortOption)}
                className="w-full rounded-lg border border-border-subtle bg-surface-bg px-3 py-2.5 text-sm text-text-main focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              >
                <option value="featured">Sort: Featured</option>
                <option value="rating">Sort: Highest Rated</option>
                <option value="price-asc">Sort: Lowest Price</option>
                <option value="duration-asc">Sort: Shortest</option>
              </select>
            </div>
          </div>

          {/* Results Bar + UI State Preview Switcher */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-sm text-text-secondary">
              <span className="inline-flex items-center gap-1.5 font-medium text-text-main">
                <Filter className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                Showing {filteredCourses.length} of {DEMO_COURSES.length} demo courses
              </span>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset filters
                </button>
              ) : null}
            </div>

            <div
              className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-card p-1 text-xs"
              role="group"
              aria-label="Preview catalog UI states"
            >
              <SlidersHorizontal
                className="mx-1.5 h-3.5 w-3.5 text-text-secondary"
                aria-hidden="true"
              />
              {(["ready", "loading", "error"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  aria-pressed={viewMode === mode}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-medium capitalize transition",
                    viewMode === mode
                      ? "bg-brand-primary text-white"
                      : "text-text-secondary hover:text-text-main",
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Catalog Content */}
          <div className="mt-8">
            {viewMode === "loading" ? (
              <LoadingState
                title="Loading demo catalog"
                description="Previewing the loading state used when live course queries run in M2+."
              />
            ) : viewMode === "error" ? (
              <ErrorState
                title="Simulated catalog fetch error"
                description="Previewing the recoverable error state for catalog queries. Click Retry to restore the demo courses."
                onRetry={() => setViewMode("ready")}
              />
            ) : filteredCourses.length === 0 ? (
              <EmptyState
                title="No courses match those filters"
                description="Try broadening your search keywords, changing the category, or resetting all filters."
                action={
                  <Button variant="primary" onClick={resetAllFilters}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Reset All Filters
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredCourses.map((course) => (
                  <CourseCard key={course.id} course={course} onPreview={setPreviewCourse} />
                ))}
              </div>
            )}
          </div>
        </Container>
      </section>

      <CoursePreviewModal course={previewCourse} onClose={() => setPreviewCourse(null)} />
    </>
  );
}
