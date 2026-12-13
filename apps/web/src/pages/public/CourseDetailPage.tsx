import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import type {
  CourseDetailDto,
  CourseLessonDto,
  CourseReportReason,
  CourseReviewDto,
  EnrollmentDto,
  LessonType,
} from "@skillsphere/shared-types";
import { createCourseReportSchema } from "@skillsphere/validation";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  Flag,
  FolderDown,
  Globe,
  HelpCircle,
  Lock,
  MessageSquare,
  PlayCircle,
  Radio,
  ShieldCheck,
  Star,
  Users,
  Video,
} from "lucide-react";
import { CheckoutModal, type CheckoutTarget } from "@/components/billing/CheckoutModal";
import { PageMeta } from "@/components/common/PageMeta";
import { ErrorState } from "@/components/common/StateFeedback";
import { CourseThumbnail } from "@/components/courses/CourseThumbnail";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { ApiClientError } from "@/services/apiClient";
import {
  listCourseReviews,
  submitCommunityReport,
  upsertCourseReview,
} from "@/services/communityService";
import { getPublicCourseDetail, reportCourse } from "@/services/courseService";
import {
  enrollInCourse,
  fetchLessonMediaBlob,
  listMyEnrollments,
} from "@/services/learningService";
import { useAuthStore } from "@/store/authStore";
import {
  formatCourseLevel,
  formatCoursePrice,
  formatDuration,
  resolveThumbnailSrc,
} from "@/utils/courseFormat";

function LessonTypeIcon({ type }: { type: LessonType }) {
  if (type === "video") {
    return <Video className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />;
  }
  if (type === "quiz") {
    return <HelpCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />;
  }
  if (type === "resource") {
    return <FolderDown className="h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />;
  }
  if (type === "assignment") {
    return <ClipboardList className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />;
  }
  if (type === "live") {
    return <Radio className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />;
  }
  return <FileText className="h-4 w-4 shrink-0 text-brand-secondary" aria-hidden="true" />;
}

export function CourseDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const [coverFailed, setCoverFailed] = useState(false);

  const [course, setCourse] = useState<CourseDetailDto | null>(null);
  const [enrollment, setEnrollment] = useState<EnrollmentDto | null>(null);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [previewLesson, setPreviewLesson] = useState<CourseLessonDto | null>(null);
  const [previewMediaUrl, setPreviewMediaUrl] = useState<string | null>(null);
  const [previewMediaMime, setPreviewMediaMime] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<CourseReportReason>("inaccurate_content");
  const [reportDetails, setReportDetails] = useState("");
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const [reviews, setReviews] = useState<CourseReviewDto[]>([]);
  const [reviewRating, setReviewRating] = useState("5");
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(null);

  const loadCourse = useCallback(async () => {
    if (!slug) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getPublicCourseDetail(slug);
      setCourse(data);
      listCourseReviews(data.id)
        .then((res) => setReviews(res.reviews))
        .catch(() => {});
      const firstSection = data.sections[0];
      if (firstSection) {
        setExpandedSections({ [firstSection.sectionId]: true });
      }
      if (user) {
        listMyEnrollments()
          .then((list) => {
            const matched =
              list.find((item) => item.courseId === data.id && item.status !== "revoked") ?? null;
            setEnrollment(matched);
          })
          .catch(() => {});
      } else {
        setEnrollment(null);
      }
      setCoverFailed(false);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Course not found or no longer published.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [slug, user]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  useEffect(() => {
    return () => {
      if (previewMediaUrl) {
        URL.revokeObjectURL(previewMediaUrl);
      }
    };
  }, [previewMediaUrl]);

  const closePreviewModal = () => {
    setPreviewLesson(null);
    setPreviewError(null);
    setPreviewMediaMime(null);
    setPreviewMediaUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const openFreePreview = async (lesson: CourseLessonDto) => {
    if (!course) return;
    setPreviewLesson(lesson);
    setPreviewError(null);
    setPreviewMediaMime(null);
    setPreviewMediaUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (!lesson.mediaAssetKey) return;
    setPreviewLoading(true);
    try {
      const { blob, mimeType } = await fetchLessonMediaBlob(course.id, lesson.lessonId);
      setPreviewMediaUrl(URL.createObjectURL(blob));
      setPreviewMediaMime(mimeType);
    } catch (err) {
      setPreviewError(
        err instanceof ApiClientError ? err.message : "Could not load preview media.",
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleEnrollFree = async () => {
    if (!course) return;
    setEnrollError(null);
    setIsEnrolling(true);
    try {
      await enrollInCourse(course.id);
      navigate(`/learn/${course.slug}`);
    } catch (err) {
      setEnrollError(err instanceof ApiClientError ? err.message : "Unable to enroll right now.");
    } finally {
      setIsEnrolling(false);
    }
  };

  const handleSaveReview = async () => {
    if (!course) return;
    setReviewError(null);
    setReviewNotice(null);
    setIsSavingReview(true);
    try {
      const res = await upsertCourseReview(course.id, {
        rating: Number(reviewRating),
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
      });
      setCourse((prev) =>
        prev
          ? {
              ...prev,
              ratingAverage: res.summary.ratingAverage,
              ratingCount: res.summary.ratingCount,
              reviewSummary: res.summary,
            }
          : prev,
      );
      setReviews((prev) => [res.review, ...prev.filter((r) => r.id !== res.review.id)]);
      setReviewTitle("");
      setReviewComment("");
      setReviewNotice("Verified course review saved.");
    } catch (err) {
      setReviewError(err instanceof ApiClientError ? err.message : "Could not save review.");
    } finally {
      setIsSavingReview(false);
    }
  };

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  const curriculumStats = useMemo(() => {
    if (!course) {
      return {
        videoCount: 0,
        articleCount: 0,
        quizCount: 0,
        resourceCount: 0,
        freePreviewCount: 0,
      };
    }
    let videoCount = 0;
    let articleCount = 0;
    let quizCount = 0;
    let resourceCount = 0;
    let freePreviewCount = 0;
    for (const sec of course.sections) {
      for (const les of sec.lessons) {
        if (les.type === "video") videoCount += 1;
        else if (les.type === "quiz") quizCount += 1;
        else if (les.type === "resource") resourceCount += 1;
        else articleCount += 1;
        if (les.isFreePreview) freePreviewCount += 1;
      }
    }
    return { videoCount, articleCount, quizCount, resourceCount, freePreviewCount };
  }, [course]);

  const allExpanded = useMemo(() => {
    if (!course || course.sections.length === 0) return false;
    return course.sections.every((sec) => Boolean(expandedSections[sec.sectionId]));
  }, [course, expandedSections]);

  const handleToggleAllSections = () => {
    if (!course) return;
    const target = !allExpanded;
    const next: Record<string, boolean> = {};
    for (const sec of course.sections) {
      next[sec.sectionId] = target;
    }
    setExpandedSections(next);
  };

  const handleSubmitReport = async () => {
    if (!course) return;
    setReportError(null);
    setReportStatus(null);
    const parsed = createCourseReportSchema.safeParse({
      reason: reportReason,
      details: reportDetails,
    });
    if (!parsed.success) {
      setReportError(parsed.error.issues[0]?.message ?? "Provide detailed report notes.");
      return;
    }

    setIsSubmittingReport(true);
    try {
      await reportCourse(course.id, parsed.data);
      setReportStatus("Thank you. Your report has been queued for administrator review.");
      setReportDetails("");
    } catch (err) {
      setReportError(
        err instanceof ApiClientError ? err.message : "Could not submit your course report.",
      );
    } finally {
      setIsSubmittingReport(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-surface-bg py-14">
        <Container>
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-2xl bg-surface-muted" />
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="h-64 animate-pulse rounded-2xl bg-surface-muted lg:col-span-8" />
              <div className="h-64 animate-pulse rounded-2xl bg-surface-muted lg:col-span-4" />
            </div>
            <p className="text-sm text-text-secondary">Loading course details...</p>
          </div>
        </Container>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="bg-surface-bg py-14">
        <Container className="max-w-2xl">
          <ErrorState
            description={error ?? "Course not found."}
            onRetry={() => {
              void loadCourse();
            }}
          />
          <div className="mt-6 text-center">
            <LinkButton to="/courses" variant="outline">
              Browse Published Courses
            </LinkButton>
          </div>
        </Container>
      </div>
    );
  }

  const isEnrolled = Boolean(enrollment);
  const imageSrc = resolveThumbnailSrc(course.thumbnailUrl);
  const continueLearningUrl = `/learn/${course.slug}${
    enrollment?.lastLessonId ? `?lesson=${encodeURIComponent(enrollment.lastLessonId)}` : ""
  }`;
  const hasRatings = course.ratingCount > 0;
  const visibleReviews =
    reviews.length > 0
      ? reviews
      : course.reviewSummary.recentReviews.map((r) => ({
          ...r,
          title: "",
          courseId: course.id,
          userId: "",
          isHidden: false,
          updatedAt: r.createdAt,
        }));

  return (
    <div className="bg-surface-bg pb-14">
      <PageMeta title={course.title} description={course.subtitle} />

      {/* Deep Navy Coursera-Style Course Hero */}
      <section className="border-b border-slate-800 bg-[#101B36] py-10 text-white sm:py-12">
        <Container>
          <div className="mb-5">
            <LinkButton
              to="/courses"
              variant="ghost"
              size="sm"
              className="border border-white/20 bg-white/10 !text-white hover:bg-white/20 hover:!text-white"
            >
              ← Back to Courses
            </LinkButton>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2">
                {course.categoryName ? <Badge tone="violet">{course.categoryName}</Badge> : null}
                <Badge tone="neutral">{formatCourseLevel(course.level)}</Badge>
                <Badge tone="teal">{course.language}</Badge>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {course.title}
              </h1>
              <p className="max-w-3xl text-base leading-relaxed text-slate-200">
                {course.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-1 text-sm text-slate-200">
                {hasRatings ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                    <strong className="text-white">{course.ratingAverage.toFixed(1)}</strong>
                    <span className="text-slate-300">
                      ({course.ratingCount} review{course.ratingCount === 1 ? "" : "s"})
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <Star className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    New course • No reviews yet
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-brand-accent" aria-hidden="true" />
                  {course.enrollmentCount.toLocaleString()} student
                  {course.enrollmentCount === 1 ? "" : "s"} enrolled
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-violet-300" aria-hidden="true" />
                  {course.totalLessons} lesson{course.totalLessons === 1 ? "" : "s"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-teal-300" aria-hidden="true" />
                  {formatDuration(course.totalDurationMinutes)} total
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-4 w-4 text-slate-300" aria-hidden="true" />
                  {course.language}
                </span>
              </div>

              {course.instructor ? (
                <div className="flex flex-wrap items-center gap-3 pt-1 text-sm text-slate-200">
                  <span>
                    Instructor:{" "}
                    <strong className="font-semibold text-white">
                      {course.instructor.displayName}
                    </strong>
                  </span>
                  {course.instructor.isVerifiedEducator ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2.5 py-0.5 text-xs font-semibold text-teal-200 ring-1 ring-teal-400/30">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Verified Educator
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </Container>
      </section>

      <Container className="mt-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Main Course Content */}
          <div className="space-y-8 lg:col-span-8">
            {course.learningOutcomes.length > 0 ? (
              <Card>
                <CardContent className="space-y-4">
                  <h2 className="text-lg font-bold text-text-main">What You Will Learn</h2>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {course.learningOutcomes.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm text-text-secondary"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardContent className="space-y-4">
                <h2 className="text-lg font-bold text-text-main">Course Description</h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-text-secondary">
                  {course.description}
                </p>

                {course.prerequisites.length > 0 ? (
                  <div className="border-t border-border-subtle pt-4">
                    <h3 className="text-sm font-semibold text-text-main">Prerequisites</h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text-secondary">
                      {course.prerequisites.map((req) => (
                        <li key={req}>{req}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {course.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 border-t border-border-subtle pt-4">
                    {course.tags.map((tag) => (
                      <Badge key={tag} tone="neutral">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {/* Curriculum Outline */}
            <Card>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-text-main">Course Curriculum</h2>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      {course.sections.length} section(s) • {course.totalLessons} lesson(s) •{" "}
                      {formatDuration(course.totalDurationMinutes)}
                      {curriculumStats.freePreviewCount > 0
                        ? ` • ${curriculumStats.freePreviewCount} free preview(s)`
                        : ""}
                    </p>
                  </div>
                  {course.sections.length > 1 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleToggleAllSections}
                    >
                      {allExpanded ? "Collapse All" : "Expand All"}
                    </Button>
                  ) : null}
                </div>

                {course.sections.length === 0 ? (
                  <p className="rounded-xl border border-border-subtle bg-surface-bg px-4 py-6 text-center text-sm text-text-secondary">
                    Syllabus modules are being finalized by the instructor.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {course.sections.map((section) => {
                      const isOpen = Boolean(expandedSections[section.sectionId]);
                      const secDuration = section.lessons.reduce(
                        (sum, l) => sum + (l.durationMinutes ?? 0),
                        0,
                      );
                      return (
                        <div
                          key={section.sectionId}
                          className="overflow-hidden rounded-xl border border-border-subtle bg-surface-bg"
                        >
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => toggleSection(section.sectionId)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left font-semibold text-text-main transition hover:bg-surface-muted"
                          >
                            <span className="flex items-center gap-2 text-sm">
                              {isOpen ? (
                                <ChevronDown className="h-4 w-4 shrink-0 text-text-secondary" />
                              ) : (
                                <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
                              )}
                              <span>{section.title}</span>
                            </span>
                            <span className="shrink-0 text-xs font-normal text-text-secondary">
                              {section.lessons.length} lesson(s) • {formatDuration(secDuration)}
                            </span>
                          </button>

                          {isOpen ? (
                            <ul className="divide-y divide-border-subtle border-t border-border-subtle bg-surface-card">
                              {section.lessons.map((lesson) => (
                                <li
                                  key={lesson.lessonId}
                                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                                >
                                  <div className="flex items-center gap-2.5">
                                    {lesson.isFreePreview ? (
                                      <Eye
                                        className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <Lock
                                        className="h-4 w-4 shrink-0 text-text-secondary"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <LessonTypeIcon type={lesson.type} />
                                    <div>
                                      <p className="font-medium text-text-main">{lesson.title}</p>
                                      <p className="text-xs capitalize text-text-secondary">
                                        {lesson.type} • {lesson.durationMinutes} min
                                        {lesson.isFreePreview ? " • Preview enabled" : ""}
                                      </p>
                                    </div>
                                  </div>

                                  {lesson.isFreePreview ? (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => void openFreePreview(lesson)}
                                    >
                                      Free Preview
                                    </Button>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Instructor Card */}
            {course.instructor ? (
              <Card>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-text-main">Your Instructor</h2>
                    {course.instructor.isVerifiedEducator ? (
                      <Badge tone="teal">
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        Verified Educator
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-start gap-4">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-primary/10 text-base font-bold text-brand-primary"
                      aria-hidden="true"
                    >
                      {course.instructor.displayName
                        .split(" ")
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase() ?? "")
                        .join("") || "IN"}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-base font-bold text-text-main">
                        {course.instructor.displayName}
                      </p>
                      {course.instructor.headline ? (
                        <p className="text-sm font-medium text-text-secondary">
                          {course.instructor.headline}
                        </p>
                      ) : null}
                      {course.instructor.qualificationsSummary ? (
                        <p className="text-xs text-text-secondary">
                          {course.instructor.qualificationsSummary}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {(course.instructor.publishedCoursesCount ?? 0) > 0 ||
                  (course.instructor.totalStudentsCount ?? 0) > 0 ? (
                    <div className="flex flex-wrap gap-4 rounded-xl border border-border-subtle bg-surface-bg px-4 py-2.5 text-xs text-text-secondary">
                      {(course.instructor.publishedCoursesCount ?? 0) > 0 ? (
                        <span>
                          <strong className="text-text-main">
                            {course.instructor.publishedCoursesCount}
                          </strong>{" "}
                          published course
                          {course.instructor.publishedCoursesCount === 1 ? "" : "s"}
                        </span>
                      ) : null}
                      {(course.instructor.totalStudentsCount ?? 0) > 0 ? (
                        <span>
                          <strong className="text-text-main">
                            {course.instructor.totalStudentsCount?.toLocaleString()}
                          </strong>{" "}
                          total learner
                          {course.instructor.totalStudentsCount === 1 ? "" : "s"}
                        </span>
                      ) : null}
                      {course.instructor.languages && course.instructor.languages.length > 0 ? (
                        <span>Languages: {course.instructor.languages.join(", ")}</span>
                      ) : null}
                    </div>
                  ) : null}

                  {course.instructor.bio ? (
                    <p className="whitespace-pre-line text-sm leading-relaxed text-text-secondary">
                      {course.instructor.bio}
                    </p>
                  ) : null}

                  {course.instructor.expertiseAreas.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {course.instructor.expertiseAreas.map((area) => (
                        <Badge key={area} tone="violet">
                          {area}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            {/* Reviews Summary */}
            <Card>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-text-main">Learner Reviews</h2>
                  {course.reviewSummary.ratingCount > 0 ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {course.reviewSummary.ratingAverage.toFixed(1)} average •{" "}
                      {course.reviewSummary.ratingCount} review
                      {course.reviewSummary.ratingCount === 1 ? "" : "s"}
                    </div>
                  ) : null}
                </div>

                {reviewNotice ? (
                  <p role="status" className="text-xs font-medium text-teal-700 dark:text-teal-300">
                    {reviewNotice}
                  </p>
                ) : null}
                {reviewError ? (
                  <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                    {reviewError}
                  </p>
                ) : null}

                {isEnrolled ? (
                  <div className="space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-text-main">
                      Write a Verified Review
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Select
                        label="Rating"
                        value={reviewRating}
                        onChange={(e) => setReviewRating(e.target.value)}
                      >
                        <option value="5">5 - Excellent</option>
                        <option value="4">4 - Good</option>
                        <option value="3">3 - Average</option>
                        <option value="2">2 - Fair</option>
                        <option value="1">1 - Poor</option>
                      </Select>
                      <div className="sm:col-span-2">
                        <Input
                          label="Review Headline"
                          placeholder="Clear practical examples"
                          value={reviewTitle}
                          onChange={(e) => setReviewTitle(e.target.value)}
                        />
                      </div>
                    </div>
                    <Textarea
                      label="Your Review"
                      rows={3}
                      placeholder="Share how this course helped you..."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={isSavingReview}
                      onClick={() => void handleSaveReview()}
                    >
                      {isSavingReview ? "Saving..." : "Submit Verified Review"}
                    </Button>
                  </div>
                ) : null}

                {visibleReviews.length === 0 ? (
                  <p className="text-xs text-text-secondary">
                    No written reviews yet. Enrolled learners can submit verified reviews above.
                  </p>
                ) : (
                  <ul className="space-y-3 pt-2">
                    {visibleReviews.map((review) => (
                      <li
                        key={review.id}
                        className="rounded-xl border border-border-subtle bg-surface-bg p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between font-semibold text-text-main">
                          <span>{review.reviewerName}</span>
                          <span className="inline-flex items-center gap-1">
                            <Star
                              className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                              aria-hidden="true"
                            />
                            {review.rating} / 5
                          </span>
                        </div>
                        {review.title ? (
                          <p className="mt-1 font-semibold text-text-main">{review.title}</p>
                        ) : null}
                        <p className="mt-1 leading-relaxed text-text-secondary">{review.comment}</p>
                        {user ? (
                          <button
                            type="button"
                            onClick={() => {
                              void submitCommunityReport({
                                targetType: "review",
                                targetId: review.id,
                                reason: "Inappropriate review content",
                                details: "Reported from course detail page",
                              }).then(() =>
                                setReviewNotice("Review reported for moderator review."),
                              );
                            }}
                            className="mt-2 text-[11px] font-medium text-text-secondary hover:text-text-main"
                          >
                            Report review
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Pricing, Enrollment & Inclusions Sidebar */}
          <div className="lg:col-span-4">
            <Card className="sticky top-24 overflow-hidden">
              {imageSrc && !coverFailed ? (
                <img
                  src={imageSrc}
                  alt={`${course.title} cover`}
                  onError={() => setCoverFailed(true)}
                  className="aspect-[16/9] w-full border-b border-border-subtle object-cover"
                />
              ) : (
                <CourseThumbnail
                  title={course.title}
                  categoryName={course.categoryName ?? "SkillSphere"}
                  theme="violet"
                />
              )}
              <CardContent className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-extrabold text-text-main">
                    {formatCoursePrice(course)}
                  </span>
                  <Badge tone={course.pricing.isFree ? "teal" : "amber"}>
                    {course.pricing.isFree ? "Open Access" : course.pricing.currency}
                  </Badge>
                </div>

                {enrollment ? (
                  <div className="space-y-2.5 rounded-xl border border-brand-primary/20 bg-brand-primary/5 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-text-main">Your Progress</span>
                      <span className="font-bold text-brand-primary">
                        {enrollment.progressPercent}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full bg-brand-primary transition-all"
                        style={{ width: `${enrollment.progressPercent}%` }}
                      />
                    </div>
                    <LinkButton to={continueLearningUrl} variant="primary" className="w-full">
                      <PlayCircle className="h-4 w-4" aria-hidden="true" />
                      Continue Learning
                    </LinkButton>
                  </div>
                ) : course.pricing.isFree ? (
                  user ? (
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      disabled={isEnrolling}
                      onClick={() => void handleEnrollFree()}
                    >
                      {isEnrolling ? "Enrolling..." : "Enroll for Free"}
                    </Button>
                  ) : (
                    <LinkButton
                      to="/login"
                      state={{ from: location }}
                      variant="primary"
                      className="w-full"
                    >
                      Sign In to Enroll Free
                    </LinkButton>
                  )
                ) : user ? (
                  <Button
                    type="button"
                    variant="primary"
                    className="w-full"
                    onClick={() =>
                      setCheckoutTarget({
                        itemType: "course",
                        title: course.title,
                        courseId: course.id,
                        currency: course.pricing.currency,
                        thumbnailUrl: course.thumbnailUrl,
                      })
                    }
                  >
                    Buy Course &amp; Enroll ({formatCoursePrice(course)})
                  </Button>
                ) : (
                  <LinkButton
                    to="/login"
                    state={{ from: location }}
                    variant="primary"
                    className="w-full"
                  >
                    Sign In to Purchase
                  </LinkButton>
                )}

                {enrollError ? (
                  <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                    {enrollError}
                  </p>
                ) : null}

                {/* Authentic "This Course Includes" summary */}
                <div className="space-y-2 border-t border-border-subtle pt-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-text-main">
                    This Course Includes
                  </p>
                  <ul className="space-y-2 text-xs text-text-secondary">
                    <li className="flex items-center gap-2">
                      <Clock
                        className="h-3.5 w-3.5 shrink-0 text-brand-primary"
                        aria-hidden="true"
                      />
                      {formatDuration(course.totalDurationMinutes)} structured learning content
                    </li>
                    {curriculumStats.videoCount > 0 ? (
                      <li className="flex items-center gap-2">
                        <Video
                          className="h-3.5 w-3.5 shrink-0 text-brand-primary"
                          aria-hidden="true"
                        />
                        {curriculumStats.videoCount} video lesson
                        {curriculumStats.videoCount === 1 ? "" : "s"}
                      </li>
                    ) : null}
                    {curriculumStats.articleCount > 0 ? (
                      <li className="flex items-center gap-2">
                        <FileText
                          className="h-3.5 w-3.5 shrink-0 text-brand-secondary"
                          aria-hidden="true"
                        />
                        {curriculumStats.articleCount} reading / article lesson
                        {curriculumStats.articleCount === 1 ? "" : "s"}
                      </li>
                    ) : null}
                    {curriculumStats.quizCount > 0 ? (
                      <li className="flex items-center gap-2">
                        <HelpCircle
                          className="h-3.5 w-3.5 shrink-0 text-amber-600"
                          aria-hidden="true"
                        />
                        {curriculumStats.quizCount} graded quiz
                        {curriculumStats.quizCount === 1 ? "" : "zes"}
                      </li>
                    ) : null}
                    {curriculumStats.resourceCount > 0 ? (
                      <li className="flex items-center gap-2">
                        <FolderDown
                          className="h-3.5 w-3.5 shrink-0 text-teal-600"
                          aria-hidden="true"
                        />
                        {curriculumStats.resourceCount} downloadable resource
                        {curriculumStats.resourceCount === 1 ? "" : "s"}
                      </li>
                    ) : null}
                    <li className="flex items-center gap-2">
                      <Award className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
                      Verifiable SkillSphere completion certificate
                    </li>
                  </ul>
                </div>

                {user && user.id !== course.teacherId ? (
                  <LinkButton
                    to={`/messages?recipient=${course.teacherId}&courseId=${course.id}`}
                    variant="outline"
                    size="sm"
                    className="w-full justify-center"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    Message Instructor
                  </LinkButton>
                ) : null}

                {user ? (
                  <div className="border-t border-border-subtle pt-4">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full justify-center"
                      onClick={() => {
                        setReportError(null);
                        setReportStatus(null);
                        setIsReportOpen(true);
                      }}
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      Report Course Content
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </div>
      </Container>

      <Modal
        open={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        title="Report Course Content"
        description="Submit a moderation concern for administrator review."
      >
        <div className="space-y-4">
          {reportStatus ? (
            <div
              role="status"
              className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"
            >
              {reportStatus}
            </div>
          ) : null}
          {reportError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {reportError}
            </div>
          ) : null}

          <Select
            label="Reason"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value as CourseReportReason)}
          >
            <option value="inaccurate_content">Inaccurate or Misleading Content</option>
            <option value="copyright">Copyright or Intellectual Property</option>
            <option value="broken_media">Broken Media / Preview</option>
            <option value="spam_or_scam">Spam or Promotional Abuse</option>
            <option value="inappropriate">Inappropriate Content</option>
            <option value="other">Other Concern</option>
          </Select>

          <Textarea
            label="Details"
            rows={4}
            placeholder="Describe the specific issue and where it occurs..."
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
          />

          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsReportOpen(false)}>
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={isSubmittingReport}
              onClick={() => void handleSubmitReport()}
            >
              {isSubmittingReport ? "Submitting..." : "Submit Report"}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        open={Boolean(previewLesson)}
        onClose={closePreviewModal}
        title={previewLesson ? `Free Preview: ${previewLesson.title}` : "Free Preview"}
        description={
          previewLesson ? `${previewLesson.type} • ${previewLesson.durationMinutes} min` : undefined
        }
      >
        {previewLesson ? (
          <div className="space-y-4">
            {previewLoading ? (
              <div className="flex aspect-video items-center justify-center rounded-xl bg-slate-900 text-xs text-slate-300">
                Loading preview media...
              </div>
            ) : previewError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                {previewError}
              </div>
            ) : previewMediaUrl ? (
              previewMediaMime?.startsWith("video/") ? (
                <video
                  src={previewMediaUrl}
                  controls
                  className="aspect-video w-full rounded-xl bg-black"
                />
              ) : previewMediaMime?.startsWith("image/") ? (
                <img
                  src={previewMediaUrl}
                  alt={previewLesson.title}
                  className="max-h-96 w-full rounded-xl border border-border-subtle object-contain"
                />
              ) : (
                <div className="space-y-3">
                  <iframe
                    src={previewMediaUrl}
                    title={previewLesson.title}
                    className="h-80 w-full rounded-xl border border-border-subtle"
                  />
                  <a
                    href={previewMediaUrl}
                    download={`${previewLesson.title}.${previewMediaMime?.split("/")[1]?.replace("jpeg", "jpg") || "pdf"}`}
                    className="inline-flex text-xs font-semibold text-brand-primary hover:underline"
                  >
                    Download Preview Material
                  </a>
                </div>
              )
            ) : (
              <div className="rounded-xl border border-border-subtle bg-surface-bg p-4 text-sm text-text-secondary">
                No uploaded video/PDF file is attached to this preview lesson yet. Enroll to study
                the complete lesson notes and exercises inside the Course Player.
              </div>
            )}

            {previewLesson.description ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-text-secondary">
                {previewLesson.description}
              </p>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={closePreviewModal}>
                Close
              </Button>
              {course.pricing.isFree && !isEnrolled ? (
                user ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      closePreviewModal();
                      void handleEnrollFree();
                    }}
                  >
                    Enroll Free Now
                  </Button>
                ) : (
                  <LinkButton to="/login" state={{ from: location }} variant="primary" size="sm">
                    Sign In to Enroll Free
                  </LinkButton>
                )
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>
      <CheckoutModal
        target={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
        onSuccess={() => {
          setCheckoutTarget(null);
          navigate(`/learn/${course.slug}`);
        }}
      />
    </div>
  );
}
