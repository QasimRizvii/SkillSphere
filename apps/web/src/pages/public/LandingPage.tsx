import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type {
  CategoryDto,
  CourseReviewDto,
  CourseSummaryDto,
  TeacherProfileDto,
} from "@skillsphere/shared-types";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Headphones,
  PlayCircle,
  PlaySquare,
  Quote,
  ShieldCheck,
  Star,
  UserCheck,
  Users,
} from "lucide-react";
import heroStudentLaptopImg from "@/assets/hero-student-laptop.jpg";
import { PageMeta } from "@/components/common/PageMeta";
import { ReferenceCourseCard } from "@/components/courses/ReferenceCourseCard";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Modal } from "@/components/ui/Modal";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { SKILLSPHERE_BLOG_ARTICLES, type BlogArticleItem } from "@/data/blog";
import { listCourseReviews } from "@/services/communityService";
import { listPublicCategories, listPublicCourses } from "@/services/courseService";
import { getPublicTeacherProfile } from "@/services/teacherService";
import { useAuthStore } from "@/store/authStore";
import { usePlatformStore } from "@/store/platformStore";
import { resolveCategoryIcon } from "@/utils/categoryIcons";

const HERO_BENEFITS = [
  {
    title: "Expert Instructors",
    subtitle: "Learn from industry leaders",
    icon: UserCheck,
  },
  {
    title: "Lifetime Access",
    subtitle: "Learn at your own pace",
    icon: Clock,
  },
  {
    title: "Certificates",
    subtitle: "Get certified and grow",
    icon: Award,
  },
  {
    title: "Support 24/7",
    subtitle: "AI & help center support",
    icon: Headphones,
  },
] as const;

interface EnrichedInstructorCard {
  userId: string;
  displayName: string;
  headline: string;
  expertiseAreas: string[];
  isVerifiedEducator: boolean;
  bio: string;
  publishedCourseCount: number;
}

interface FeaturedReviewItem {
  review: CourseReviewDto;
  courseTitle: string;
  courseSlug: string;
}

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const cms = usePlatformStore((s) => s.cms);
  const stats = usePlatformStore((s) => s.stats);

  const [liveCategories, setLiveCategories] = useState<CategoryDto[]>([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [liveCourses, setLiveCourses] = useState<CourseSummaryDto[]>([]);
  const [coursesLoaded, setCoursesLoaded] = useState(false);
  const [instructors, setInstructors] = useState<EnrichedInstructorCard[]>([]);
  const [featuredReviews, setFeaturedReviews] = useState<FeaturedReviewItem[]>([]);
  const [reviewPage, setReviewPage] = useState(0);
  const [activeArticle, setActiveArticle] = useState<BlogArticleItem | null>(null);

  useEffect(() => {
    let active = true;

    listPublicCategories()
      .then((cats) => {
        if (active) {
          setLiveCategories(cats);
          setCategoriesLoaded(true);
        }
      })
      .catch(() => {
        if (active) setCategoriesLoaded(true);
      });

    listPublicCourses({ limit: 5, sort: "popular" })
      .then(async (res) => {
        if (!active) return;
        const courses = res.items;
        setLiveCourses(courses);
        setCoursesLoaded(true);

        const instructorMap = new Map<string, EnrichedInstructorCard>();
        for (const c of courses) {
          const inst = c.instructor;
          if (!inst?.userId) continue;
          const existing = instructorMap.get(inst.userId);
          if (existing) {
            existing.publishedCourseCount += 1;
          } else {
            instructorMap.set(inst.userId, {
              userId: inst.userId,
              displayName: inst.displayName,
              headline: inst.headline,
              expertiseAreas: inst.expertiseAreas,
              isVerifiedEducator: inst.isVerifiedEducator,
              bio: "",
              publishedCourseCount: 1,
            });
          }
        }

        const uniqueInstructors = Array.from(instructorMap.values()).slice(0, 4);
        if (uniqueInstructors.length > 0) {
          const profiles = await Promise.allSettled(
            uniqueInstructors.map((item) => getPublicTeacherProfile(item.userId)),
          );
          if (!active) return;
          const enriched = uniqueInstructors.map((item, idx) => {
            const settled = profiles[idx];
            const profile: TeacherProfileDto | null =
              settled?.status === "fulfilled" ? settled.value : null;
            return {
              ...item,
              bio: profile?.bio ?? "",
              headline: profile?.headline || item.headline,
              expertiseAreas:
                profile?.expertiseAreas && profile.expertiseAreas.length > 0
                  ? profile.expertiseAreas
                  : item.expertiseAreas,
            };
          });
          setInstructors(enriched);
        }

        const reviewedCourses = courses.filter((c) => c.ratingCount > 0).slice(0, 6);
        if (reviewedCourses.length > 0) {
          const reviewResponses = await Promise.allSettled(
            reviewedCourses.map((c) => listCourseReviews(c.id)),
          );
          if (!active) return;
          const collected: FeaturedReviewItem[] = [];
          reviewResponses.forEach((resItem, idx) => {
            const sourceCourse = reviewedCourses[idx];
            if (resItem.status === "fulfilled" && sourceCourse) {
              for (const review of resItem.value.reviews.slice(0, 2)) {
                if (review.comment?.trim()) {
                  collected.push({
                    review,
                    courseTitle: sourceCourse.title,
                    courseSlug: sourceCourse.slug,
                  });
                }
              }
            }
          });
          setFeaturedReviews(collected.slice(0, 6));
        }
      })
      .catch(() => {
        if (active) setCoursesLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const isLegacyCmsTitle =
    !cms?.heroTitle ||
    cms.heroTitle === "Learn Anything. Teach Everything. Grow Everywhere." ||
    cms.heroTitle === "Learn skills. Build your future." ||
    cms.heroTitle === "Learn • Practice • Grow";

  const customHeroTitle = !isLegacyCmsTitle ? cms?.heroTitle : null;

  const isLegacyCmsSubtitle =
    !cms?.heroSubtitle ||
    cms.heroSubtitle.startsWith("Learn at your own pace with structured video courses") ||
    cms.heroSubtitle === "Structured learning platform";

  const heroDescription = isLegacyCmsSubtitle
    ? "Explore structured online courses taught by expert instructors. Learn at your own pace and build practical skills with SkillSphere AI."
    : cms.heroSubtitle;

  const totalStudents = stats?.totalStudents ?? 0;
  const totalPublishedCourses = stats?.totalPublishedCourses ?? liveCourses.length;
  const totalInstructors = stats?.totalInstructors ?? instructors.length;
  const totalReviews = stats?.totalReviews ?? 0;
  const satisfactionPercent = stats?.satisfactionPercent ?? null;

  const totalReviewPages = Math.max(1, Math.ceil(featuredReviews.length / 3));
  const visibleReviews = featuredReviews.slice(reviewPage * 3, reviewPage * 3 + 3);

  return (
    <div className="bg-surface-card text-text-main">
      <PageMeta
        title="Upgrade Your Skills. Advance Your Future."
        description="Discover structured courses, verified instructors, AI study tools, and certificates on SkillSphere AI."
      />

      {/* Section 3: Split Hero Section */}
      <section className="relative overflow-hidden border-b border-border-subtle bg-gradient-to-br from-[#F8F7FC] via-white to-[#F2EEFB] dark:from-surface-bg dark:via-surface-card dark:to-surface-bg">
        <Container className="relative py-10 sm:py-14 lg:py-16">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy & Benefits */}
            <div className="lg:col-span-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5422A8] dark:text-violet-300 sm:text-xs">
                THE BEST PLACE TO LEARN ONLINE
              </p>

              {customHeroTitle ? (
                <h1 className="mt-3 text-4xl font-extrabold leading-[1.1] tracking-tight text-text-main sm:text-5xl lg:text-[3.25rem]">
                  {customHeroTitle}
                </h1>
              ) : (
                <h1 className="mt-3 text-4xl font-extrabold leading-[1.1] tracking-tight text-[#17112B] dark:text-white sm:text-5xl lg:text-[3.25rem]">
                  Upgrade Your Skills.
                  <span className="mt-1 block text-[#5422A8] dark:text-violet-300">
                    Advance Your Future.
                  </span>
                </h1>
              )}

              <p className="mt-4 max-w-xl text-base leading-relaxed text-text-secondary sm:text-[17px]">
                {heroDescription}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <LinkButton to="/courses" variant="primary" size="lg" className="px-6">
                  Browse Courses
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
                <LinkButton to="/how-it-works" variant="outline" size="lg" className="px-6">
                  <PlayCircle className="h-4 w-4 text-[#5422A8]" aria-hidden="true" />
                  How It Works
                </LinkButton>
              </div>

              <div className="mt-9 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border-subtle pt-6 sm:grid-cols-4">
                {HERO_BENEFITS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5422A8]/10 text-[#5422A8] dark:bg-violet-500/15 dark:text-violet-300">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-text-main">{item.title}</p>
                        <p className="text-[11px] leading-snug text-text-secondary">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Educational Visual + Floating Authentic Trust Badge */}
            <div className="relative lg:col-span-6">
              <div className="relative overflow-hidden rounded-3xl border border-border-subtle/80 bg-surface-muted shadow-[0_24px_48px_-20px_rgba(23,17,43,0.22)]">
                <img
                  src={heroStudentLaptopImg}
                  alt="Student studying online on a laptop with open notebook at a sunlit desk"
                  width={960}
                  height={540}
                  loading="eager"
                  className="aspect-[16/10] w-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 hidden w-24 bg-gradient-to-r from-[#F8F7FC]/75 to-transparent dark:from-surface-card/70 lg:block"
                />
              </div>

              <div className="mt-3 flex justify-end sm:mt-0">
                <div className="sm:absolute sm:right-5 sm:top-5 sm:rounded-2xl sm:border sm:border-border-subtle sm:bg-white/95 sm:px-4 sm:py-3 sm:shadow-xl sm:backdrop-blur-md dark:sm:bg-surface-card/95">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#5422A8]/10 text-[#5422A8] dark:bg-violet-500/20 dark:text-violet-300">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
                        SkillSphere AI Community
                      </p>
                      <p className="text-sm font-extrabold text-text-main">
                        {totalStudents > 0
                          ? `${totalStudents.toLocaleString()} Active Learners`
                          : `${totalPublishedCourses} Published Courses`}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className="h-3 w-3 fill-amber-400 text-amber-400"
                            aria-hidden="true"
                          />
                        ))}
                        <span className="ml-1 text-[10px] font-medium text-text-secondary">
                          {totalReviews > 0
                            ? `${totalReviews} Verified Reviews`
                            : "AI Study Tutor Enabled"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Section 4: Browse Top Categories */}
      <section id="categories" className="bg-surface-card py-12 sm:py-14">
        <Container>
          <div className="flex items-center gap-4">
            <span className="h-px flex-1 bg-border-subtle" aria-hidden="true" />
            <h2 className="text-center text-xs font-bold uppercase tracking-[0.2em] text-text-secondary">
              Browse Top Categories
            </h2>
            <span className="h-px flex-1 bg-border-subtle" aria-hidden="true" />
          </div>

          {!categoriesLoaded ? (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-28 animate-pulse rounded-2xl border border-border-subtle bg-surface-muted"
                />
              ))}
            </div>
          ) : liveCategories.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-border-subtle bg-surface-bg p-6 text-center">
              <p className="text-sm text-text-secondary">
                No active course categories found yet. Explore all available courses in the catalog.
              </p>
              <LinkButton to="/courses" variant="outline" size="sm" className="mt-3">
                Browse Courses
              </LinkButton>
            </div>
          ) : (
            <div className="mt-8 flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible sm:pb-0 lg:grid-cols-8">
              {liveCategories.slice(0, 8).map((cat) => {
                const Icon = resolveCategoryIcon(cat.icon, cat.slug || cat.name);
                return (
                  <Link
                    key={cat.id}
                    to={`/courses?category=${encodeURIComponent(cat.slug)}`}
                    className="group flex min-w-[128px] shrink-0 flex-col items-center rounded-2xl border border-transparent p-3 text-center transition-all hover:border-border-subtle hover:bg-surface-bg sm:min-w-0"
                  >
                    <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-border-subtle bg-surface-bg text-[#5422A8] shadow-2xs transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-[#5422A8] group-hover:bg-[#5422A8] group-hover:text-white dark:text-violet-300">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="mt-3 line-clamp-2 text-xs font-bold text-text-main group-hover:text-[#5422A8] dark:group-hover:text-violet-300">
                      {cat.name}
                    </span>
                    {typeof cat.courseCount === "number" ? (
                      <span className="mt-0.5 text-[11px] font-medium text-text-secondary">
                        {cat.courseCount} {cat.courseCount === 1 ? "Course" : "Courses"}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          )}
        </Container>
      </section>

      {/* Section 5: Popular Courses */}
      <section id="courses" className="border-t border-border-subtle bg-surface-bg py-14 sm:py-16">
        <Container>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold uppercase tracking-wide text-text-main sm:text-2xl">
                Popular Courses
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                Published courses reviewed by administrators and ready for enrollment.
              </p>
            </div>
            <Link
              to="/courses"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#5422A8] transition hover:text-[#451892] dark:text-violet-300"
            >
              View All Courses
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {!coursesLoaded ? (
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-72 animate-pulse rounded-xl border border-border-subtle bg-surface-card"
                />
              ))}
            </div>
          ) : liveCourses.length === 0 ? (
            <Card className="mt-8 border-dashed bg-surface-card text-center">
              <CardContent className="py-10">
                <BookOpen className="mx-auto h-9 w-9 text-[#5422A8]" aria-hidden="true" />
                <h3 className="mt-3 text-base font-bold text-text-main">
                  No Published Courses Available Yet
                </h3>
                <p className="mx-auto mt-1 max-w-md text-sm text-text-secondary">
                  Published courses from SkillSphere educators will appear here automatically once
                  approved and published.
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  <LinkButton to="/courses" variant="primary" size="sm">
                    Open Catalog
                  </LinkButton>
                  <LinkButton to="/ai-hub" variant="outline" size="sm">
                    Explore AI Hub
                  </LinkButton>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
              {liveCourses.map((course) => (
                <ReferenceCourseCard key={course.id} course={course} />
              ))}
            </div>
          )}
        </Container>
      </section>

      {/* Section 6: Why Choose SkillSphere AI? Purple Statistics Banner */}
      <section
        id="why-skillsphere"
        className="relative overflow-hidden bg-gradient-to-r from-[#3D148A] via-[#5422A8] to-[#7138C8] py-14 text-white sm:py-16"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl"
        />
        <Container className="relative">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-violet-200">
                WHY CHOOSE SKILLSPHERE AI?
              </p>
              <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                Learn Smarter. Achieve More.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-violet-100 sm:text-base">
                Combine structured video &amp; article courses with AI study guidance, server-graded
                assessments, live workshops, and verifiable completion certificates.
              </p>
              <div className="mt-7">
                <LinkButton
                  to={user ? "/dashboard" : "/register"}
                  variant="light"
                  size="lg"
                  className="font-bold text-[#5422A8]"
                >
                  Start Learning Today
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-white/15 lg:col-span-7">
              <div className="flex flex-col items-center px-3 text-center">
                <GraduationCap className="h-7 w-7 text-violet-200" aria-hidden="true" />
                <p className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
                  {totalStudents.toLocaleString()}
                </p>
                <p className="mt-1 text-xs font-medium text-violet-200">Students Enrolled</p>
              </div>

              <div className="flex flex-col items-center px-3 text-center">
                <PlaySquare className="h-7 w-7 text-violet-200" aria-hidden="true" />
                <p className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
                  {totalPublishedCourses.toLocaleString()}
                </p>
                <p className="mt-1 text-xs font-medium text-violet-200">Online Courses</p>
              </div>

              <div className="flex flex-col items-center px-3 text-center">
                <Users className="h-7 w-7 text-violet-200" aria-hidden="true" />
                <p className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
                  {totalInstructors.toLocaleString()}
                </p>
                <p className="mt-1 text-xs font-medium text-violet-200">Expert Instructors</p>
              </div>

              <div className="flex flex-col items-center px-3 text-center">
                <Award className="h-7 w-7 text-violet-200" aria-hidden="true" />
                <p className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
                  {satisfactionPercent !== null && totalReviews > 0
                    ? `${satisfactionPercent}%`
                    : totalReviews.toLocaleString()}
                </p>
                <p className="mt-1 text-xs font-medium text-violet-200">
                  {satisfactionPercent !== null && totalReviews > 0
                    ? "Student Satisfaction"
                    : "Verified Reviews"}
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Section 7: Student Testimonials (Real DB Reviews Only) */}
      <section id="reviews" className="bg-surface-card py-14 sm:py-16">
        <Container>
          <div className="flex items-center gap-4">
            <span className="h-px flex-1 bg-border-subtle" aria-hidden="true" />
            <h2 className="text-center text-xs font-bold uppercase tracking-[0.2em] text-text-secondary">
              What Our Students Say
            </h2>
            <span className="h-px flex-1 bg-border-subtle" aria-hidden="true" />
          </div>

          {featuredReviews.length === 0 ? (
            <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-border-subtle bg-surface-bg p-8 text-center">
              <Quote className="mx-auto h-7 w-7 text-[#5422A8]" aria-hidden="true" />
              <p className="mt-3 text-base font-bold text-text-main">
                Verified Student Reviews Appear Here
              </p>
              <p className="mt-1.5 text-sm text-text-secondary">
                SkillSphere displays authentic feedback submitted by enrolled students on published
                courses. Explore the catalog to read course-specific reviews as learners publish
                them.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-8 grid gap-6 md:grid-cols-3">
                {visibleReviews.map((item) => (
                  <Card
                    key={item.review.id}
                    className="flex h-full flex-col justify-between border-border-subtle bg-surface-card shadow-[0_10px_30px_rgba(23,17,43,0.06)]"
                  >
                    <CardContent className="flex flex-1 flex-col p-6">
                      <div className="flex items-center justify-between gap-2">
                        <Quote className="h-6 w-6 text-[#5422A8]/35" aria-hidden="true" />
                        <div
                          className="flex items-center gap-0.5"
                          aria-label={`${item.review.rating} out of 5 stars`}
                        >
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={
                                idx < item.review.rating
                                  ? "h-3.5 w-3.5 fill-amber-400 text-amber-400"
                                  : "h-3.5 w-3.5 text-slate-300"
                              }
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                      </div>

                      <p className="mt-4 flex-1 text-sm leading-relaxed text-text-secondary">
                        “{item.review.comment}”
                      </p>

                      <div className="mt-6 flex items-center gap-3 border-t border-border-subtle pt-4">
                        <UserAvatar name={item.review.reviewerName} size="md" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-text-main">
                            {item.review.reviewerName}
                          </p>
                          <Link
                            to={`/courses/${item.courseSlug}`}
                            className="block truncate text-xs font-medium text-[#5422A8] hover:underline dark:text-violet-300"
                          >
                            {item.courseTitle}
                          </Link>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {totalReviewPages > 1 ? (
                <div className="mt-6 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label="Previous testimonials"
                    onClick={() =>
                      setReviewPage((prev) => (prev - 1 + totalReviewPages) % totalReviewPages)
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border-subtle text-text-secondary hover:border-brand-primary hover:text-brand-primary"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: totalReviewPages }).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`Testimonials page ${idx + 1}`}
                        onClick={() => setReviewPage(idx)}
                        className={`h-2 rounded-full transition-all ${
                          reviewPage === idx ? "w-5 bg-[#5422A8]" : "w-2 bg-border-subtle"
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="Next testimonials"
                    onClick={() => setReviewPage((prev) => (prev + 1) % totalReviewPages)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border-subtle text-text-secondary hover:border-brand-primary hover:text-brand-primary"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
            </>
          )}
        </Container>
      </section>

      {/* Instructors Spotlight (Anchored for Navbar & Footer Links) */}
      <section
        id="instructors"
        className="border-t border-border-subtle bg-surface-bg py-12 sm:py-14"
      >
        <Container>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold uppercase tracking-wide text-text-main sm:text-xl">
                Expert Instructors
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                Courses taught by verified SkillSphere educators across technology, design, and
                business.
              </p>
            </div>
            <Link
              to="/login?role=teacher"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#5422A8] transition hover:text-[#451892] dark:text-violet-300"
            >
              Teacher Workspace Sign In
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {instructors.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border-subtle bg-surface-card p-6 text-center text-sm text-text-secondary">
              Educator profiles appear automatically when instructors publish courses on
              SkillSphere.
            </div>
          ) : (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {instructors.map((inst) => (
                <Card key={inst.userId} className="bg-surface-card">
                  <CardContent className="p-5">
                    <div className="flex items-center gap-3">
                      <UserAvatar name={inst.displayName} size="md" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-text-main">
                          {inst.displayName}
                        </p>
                        <p className="truncate text-xs text-text-secondary">
                          {inst.headline || "SkillSphere Educator"}
                        </p>
                      </div>
                    </div>
                    {inst.bio ? (
                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-text-secondary">
                        {inst.bio}
                      </p>
                    ) : null}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {inst.expertiseAreas.slice(0, 2).map((area) => (
                        <Badge key={area} tone="violet">
                          {area}
                        </Badge>
                      ))}
                      <Badge tone="neutral">
                        {inst.publishedCourseCount}{" "}
                        {inst.publishedCourseCount === 1 ? "Course" : "Courses"}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </Container>
      </section>

      {/* Section 8: Latest From Our Blog */}
      <section id="blog" className="border-t border-border-subtle bg-surface-card py-14 sm:py-16">
        <Container>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold uppercase tracking-wide text-text-main sm:text-2xl">
                Latest From Our Blog
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                Practical study strategies and career guides from the SkillSphere editorial team.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveArticle(SKILLSPHERE_BLOG_ARTICLES[0]!)}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#5422A8] transition hover:text-[#451892] dark:text-violet-300"
            >
              View All Articles
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {SKILLSPHERE_BLOG_ARTICLES.map((article) => (
              <article
                key={article.id}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-[0_2px_12px_rgba(23,17,43,0.04)] transition-all hover:-translate-y-1 hover:border-brand-primary/35 hover:shadow-lg"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                  <img
                    src={article.imageSrc}
                    alt={article.imageAlt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-1.5 text-xs text-text-secondary">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{article.publishedAt}</span>
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-sm font-bold leading-snug text-text-main group-hover:text-[#5422A8] dark:group-hover:text-violet-300 sm:text-[15px]">
                    {article.title}
                  </h3>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                    <span className="text-xs font-bold text-[#5422A8] dark:text-violet-300">
                      {article.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveArticle(article)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-text-secondary transition hover:text-[#5422A8] dark:hover:text-violet-300"
                    >
                      Read More
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Interactive Blog Article Reader Modal */}
      <Modal
        open={Boolean(activeArticle)}
        onClose={() => setActiveArticle(null)}
        title={activeArticle?.title ?? ""}
        description={
          activeArticle
            ? `${activeArticle.category} • ${activeArticle.publishedAt} • ${activeArticle.readTime}`
            : undefined
        }
      >
        {activeArticle ? (
          <div className="space-y-4">
            <img
              src={activeArticle.imageSrc}
              alt={activeArticle.imageAlt}
              className="aspect-[16/9] w-full rounded-xl object-cover"
            />
            <div className="space-y-3 text-sm leading-relaxed text-text-secondary">
              {activeArticle.paragraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4">
              <div className="flex flex-wrap gap-2">
                {SKILLSPHERE_BLOG_ARTICLES.filter((a) => a.id !== activeArticle.id).map((other) => (
                  <Button
                    key={other.id}
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveArticle(other)}
                  >
                    {other.category}
                  </Button>
                ))}
              </div>
              <LinkButton
                to="/courses"
                variant="primary"
                size="sm"
                onClick={() => setActiveArticle(null)}
              >
                Explore Related Courses
              </LinkButton>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
