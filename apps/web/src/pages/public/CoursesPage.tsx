import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { CategoryDto, CourseLevel, CourseSummaryDto } from "@skillsphere/shared-types";
import { Filter, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateFeedback";
import { CatalogCourseCard } from "@/components/courses/CatalogCourseCard";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { listPublicCategories, listPublicCourses } from "@/services/courseService";
import { cn } from "@/utils/cn";

type PriceFilter = "all" | "free" | "paid";
type SortOption = "newest" | "popular" | "rating" | "price_asc" | "price_desc";

export function CoursesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get("category") ?? "all";
  const initialQ = searchParams.get("q") ?? "";
  const urlPrice = searchParams.get("price");
  const initialPrice: PriceFilter =
    urlPrice === "free" ? "free" : urlPrice === "paid" ? "paid" : "all";

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [courses, setCourses] = useState<CourseSummaryDto[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [searchQuery, setSearchQuery] = useState(initialQ);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQ);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedLevel, setSelectedLevel] = useState<"all" | CourseLevel>("all");
  const [selectedLanguage, setSelectedLanguage] = useState("all");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>(initialPrice);
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [page, setPage] = useState(1);
  const requestSeqRef = useRef(0);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const paramCat = searchParams.get("category") ?? "all";
    const paramPrice = searchParams.get("price");
    const paramQ = searchParams.get("q") ?? "";
    setSelectedCategory(paramCat);
    setPriceFilter(paramPrice === "free" ? "free" : paramPrice === "paid" ? "paid" : "all");
    if (paramQ) {
      setSearchQuery(paramQ);
      setDebouncedQuery(paramQ);
    }
  }, [searchParams]);

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedQuery(searchQuery), 150);
    return () => clearTimeout(handle);
  }, [searchQuery]);

  useEffect(() => {
    listPublicCategories()
      .then(setCategories)
      .catch(() => {
        // Categories filter falls back gracefully to All Categories if fetch fails.
      });
  }, []);

  const fetchCatalog = useCallback(async () => {
    const reqId = ++requestSeqRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const result = await listPublicCourses({
        q: debouncedQuery.trim(),
        category: selectedCategory,
        level: selectedLevel,
        language: selectedLanguage,
        priceType: priceFilter,
        sort: sortBy,
        page,
        limit: 9,
      });
      if (reqId !== requestSeqRef.current) return;
      setCourses(result.items);
      setTotalItems(result.pagination.totalItems);
      setTotalPages(result.pagination.totalPages);
    } catch (err) {
      if (reqId !== requestSeqRef.current) return;
      setError(err instanceof Error ? err.message : "Unable to load published courses right now.");
    } finally {
      if (reqId === requestSeqRef.current) setIsLoading(false);
    }
  }, [
    page,
    priceFilter,
    debouncedQuery,
    selectedCategory,
    selectedLanguage,
    selectedLevel,
    sortBy,
  ]);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const handleCategoryChange = (slug: string) => {
    setSelectedCategory(slug);
    setPage(1);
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
    setSelectedLanguage("all");
    setPriceFilter("all");
    setSortBy("newest");
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== "all" ||
    selectedLevel !== "all" ||
    selectedLanguage !== "all" ||
    priceFilter !== "all" ||
    sortBy !== "newest";

  return (
    <div className="bg-surface-bg py-12 sm:py-16">
      <PageMeta
        title="Courses"
        description="Explore published courses taught by verified SkillSphere educators across engineering, AI, product, design, and leadership."
      />

      <Container>
        <SectionHeading
          as="h1"
          eyebrow="Course Marketplace"
          title="Explore Published Courses"
          description="Browse reviewed syllabi, inspect free-preview lessons, and find verified educators across practical domains."
        />

        {/* Search and Filter Controls */}
        <div className="mt-8 rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-xs">
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <label
                htmlFor="course-search"
                className="mb-1.5 block text-xs font-semibold text-text-secondary"
              >
                Search courses
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
                  aria-hidden="true"
                />
                <input
                  id="course-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Title, topic, or tag..."
                  className="w-full rounded-lg border border-border-subtle bg-surface-bg py-2.5 pl-10 pr-3.5 text-sm text-text-main placeholder:text-text-secondary/70 focus:border-brand-primary focus:bg-surface-card focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="level-filter"
                className="mb-1.5 block text-xs font-semibold text-text-secondary"
              >
                Level
              </label>
              <select
                id="level-filter"
                value={selectedLevel}
                onChange={(event) => {
                  setSelectedLevel(event.target.value as "all" | CourseLevel);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-border-subtle bg-surface-bg px-3 py-2.5 text-sm text-text-main focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              >
                <option value="all">All Levels (Filter)</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="all_levels">All Levels Courses</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="language-filter"
                className="mb-1.5 block text-xs font-semibold text-text-secondary"
              >
                Language
              </label>
              <select
                id="language-filter"
                value={selectedLanguage}
                onChange={(event) => {
                  setSelectedLanguage(event.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-border-subtle bg-surface-bg px-3 py-2.5 text-sm text-text-main focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              >
                <option value="all">All Languages</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Spanish">Spanish</option>
                <option value="French">French</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="price-filter"
                className="mb-1.5 block text-xs font-semibold text-text-secondary"
              >
                Pricing
              </label>
              <select
                id="price-filter"
                value={priceFilter}
                onChange={(event) => {
                  setPriceFilter(event.target.value as PriceFilter);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-border-subtle bg-surface-bg px-3 py-2.5 text-sm text-text-main focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              >
                <option value="all">All Prices</option>
                <option value="free">Free Only</option>
                <option value="paid">Paid Courses</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="sort-filter"
                className="mb-1.5 block text-xs font-semibold text-text-secondary"
              >
                Sort by
              </label>
              <select
                id="sort-filter"
                value={sortBy}
                onChange={(event) => {
                  setSortBy(event.target.value as SortOption);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-border-subtle bg-surface-bg px-3 py-2.5 text-sm text-text-main focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              >
                <option value="newest">Newest</option>
                <option value="popular">Most Popular</option>
                <option value="rating">Highest Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Categories:
            </span>
            <button
              type="button"
              onClick={() => handleCategoryChange("all")}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-medium transition",
                selectedCategory === "all"
                  ? "bg-brand-primary text-white"
                  : "bg-surface-bg text-text-secondary hover:bg-surface-muted hover:text-text-main",
              )}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.slug)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium transition",
                  selectedCategory === cat.slug || selectedCategory === cat.id
                    ? "bg-brand-primary text-white"
                    : "bg-surface-bg text-text-secondary hover:bg-surface-muted hover:text-text-main",
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4 text-xs text-text-secondary">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {totalItems === 0 ? (
                  <>
                    Showing <strong className="text-text-main">0</strong> of{" "}
                    <strong className="text-text-main">0</strong> published courses
                  </>
                ) : (
                  <>
                    Showing{" "}
                    <strong className="text-text-main">
                      {(page - 1) * 9 + 1}–{(page - 1) * 9 + courses.length}
                    </strong>{" "}
                    of <strong className="text-text-main">{totalItems}</strong> published courses
                  </>
                )}
              </span>
            </div>

            {hasActiveFilters ? (
              <Button variant="ghost" size="sm" onClick={resetAllFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Filters
              </Button>
            ) : null}
          </div>
        </div>

        {/* Course Grid */}
        <div className="mt-8">
          {isLoading ? (
            <LoadingState title="Loading published courses..." />
          ) : error ? (
            <ErrorState
              description={error}
              onRetry={() => {
                void fetchCatalog();
              }}
            />
          ) : courses.length === 0 ? (
            <EmptyState
              title="No published courses match those filters"
              description="Try adjusting your search keywords, category, language, or price filters."
              action={
                hasActiveFilters ? (
                  <Button variant="outline" size="sm" onClick={resetAllFilters}>
                    Reset Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {courses.map((course) => (
                  <CatalogCourseCard key={course.id} course={course} />
                ))}
              </div>

              {totalPages > 1 ? (
                <div className="mt-8 flex items-center justify-between border-t border-border-subtle pt-6 text-sm text-text-secondary">
                  <span>
                    Page <strong className="text-text-main">{page}</strong> of{" "}
                    <strong className="text-text-main">{totalPages}</strong>
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        window.scrollTo?.({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => {
                        setPage((p) => p + 1);
                        window.scrollTo?.({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </Container>
    </div>
  );
}
