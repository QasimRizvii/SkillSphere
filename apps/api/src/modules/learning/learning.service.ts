import crypto from "node:crypto";
import type {
  AssessmentAttemptFeedbackDto,
  AssessmentAttemptResultDto,
  AssessmentDto,
  AssignmentDto,
  AssignmentSubmissionDto,
  CertificateDto,
  CertificateVerificationDto,
  CourseDetailDto,
  EnrollmentDto,
  LearnerAssignmentViewDto,
  LessonProgressDto,
  ModuleProgressSummaryDto,
  PendingAssignmentSummaryDto,
  RecentLessonActivityDto,
  RecentQuizResultDto,
  StudentLearningDashboardDto,
  TeacherAssessmentDto,
  TeacherCourseEngagementDto,
} from "@skillsphere/shared-types";
import type {
  GradeAssignmentSubmissionInput,
  SubmitAssessmentAttemptInput,
  UpdateLessonProgressInput,
  UpsertAssessmentInput,
  UpsertAssignmentInput,
} from "@skillsphere/validation";
import { AppError } from "../../utils/appError.js";
import { buildCertificatePdfBuffer } from "../../utils/certificatePdf.js";
import {
  type DocumentStorageProvider,
  inferCourseMediaMimeType,
  validateUploadedAssignmentFile,
} from "../../utils/documentStorage.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import type { NotificationDispatcher } from "../../utils/notificationDispatcher.js";
import {
  type ICourseRepository,
  type StoredCourseRecord,
  toCourseDetailDto,
} from "../courses/course.repository.js";
import {
  type ILearningRepository,
  type StoredEnrollmentRecord,
  toAssignmentDto,
  toAssignmentSubmissionDto,
  toCertificateDto,
  toCertificateVerificationDto,
  toEnrollmentDto,
  toLearnerAssessmentDto,
  toLessonProgressDto,
  toTeacherAssessmentDto,
} from "./learning.repository.js";

function flattenCourseLessons(course: StoredCourseRecord) {
  return [...course.sections]
    .sort((a, b) => a.order - b.order)
    .flatMap((section) =>
      [...section.lessons]
        .sort((a, b) => a.order - b.order)
        .map((lesson) => ({ sectionId: section.sectionId, lesson })),
    );
}

interface CompletionMetrics {
  progressPercent: number;
  completedLessonsCount: number;
  totalLessons: number;
  requiredLessonsCount: number;
  completedRequiredLessonsCount: number;
  remainingRequiredLessonsCount: number;
  completedModulesCount: number;
  totalModulesCount: number;
  moduleProgress: ModuleProgressSummaryDto[];
  mandatoryQuizzesCount: number;
  passedMandatoryQuizzesCount: number;
  certificateEligible: boolean;
}

function computeCourseCompletionMetrics(
  course: StoredCourseRecord,
  completedSet: Set<string>,
  assessments: Array<{ id: string; lessonId: string; passingScorePercent: number }>,
  bestScoreByAssessmentId: Map<string, number>,
  passedByAssessmentId: Map<string, boolean>,
): CompletionMetrics {
  const settings = course.certificateSettings ?? {
    requireAllMandatoryLessons: true,
    requireAllQuizzesPassed: true,
    minimumQuizPassingPercent: 70,
    requireFinalAssessment: false,
    finalAssessmentLessonId: null,
  };

  const assessmentByLessonId = new Map(assessments.map((a) => [a.lessonId, a]));
  const allLessons = flattenCourseLessons(course);
  const totalLessons = allLessons.length;

  const isQuizPassed = (lessonId: string): boolean => {
    const assessment = assessmentByLessonId.get(lessonId);
    if (!assessment) return completedSet.has(lessonId);
    const requiredScore = Math.max(
      assessment.passingScorePercent,
      settings.minimumQuizPassingPercent,
    );
    const bestScore = bestScoreByAssessmentId.get(assessment.id) ?? -1;
    return Boolean(passedByAssessmentId.get(assessment.id)) && bestScore >= requiredScore;
  };

  const isLessonSatisfied = (lesson: { lessonId: string; type: string }): boolean => {
    if (lesson.type === "quiz" && assessmentByLessonId.has(lesson.lessonId)) {
      return isQuizPassed(lesson.lessonId);
    }
    return completedSet.has(lesson.lessonId);
  };

  const explicitMandatory = allLessons.filter(({ lesson }) => {
    if (lesson.type === "quiz") {
      return (
        settings.requireAllQuizzesPassed ||
        lesson.isMandatory !== false ||
        (settings.requireFinalAssessment && settings.finalAssessmentLessonId === lesson.lessonId)
      );
    }
    return settings.requireAllMandatoryLessons ? lesson.isMandatory !== false : false;
  });

  const requiredLessons = explicitMandatory.length > 0 ? explicitMandatory : allLessons;

  const requiredLessonsCount = requiredLessons.length;
  const completedRequiredLessonsCount = requiredLessons.filter(({ lesson }) =>
    isLessonSatisfied(lesson),
  ).length;
  const remainingRequiredLessonsCount = Math.max(
    0,
    requiredLessonsCount - completedRequiredLessonsCount,
  );
  const completedLessonsCount = allLessons.filter(({ lesson }) => isLessonSatisfied(lesson)).length;

  const progressPercent =
    requiredLessonsCount > 0
      ? Math.min(100, Math.round((completedRequiredLessonsCount / requiredLessonsCount) * 100))
      : 0;

  const requiredQuizLessons = requiredLessons.filter(
    ({ lesson }) => lesson.type === "quiz" && assessmentByLessonId.has(lesson.lessonId),
  );
  const mandatoryQuizzesCount = requiredQuizLessons.length;
  const passedMandatoryQuizzesCount = requiredQuizLessons.filter(({ lesson }) =>
    isQuizPassed(lesson.lessonId),
  ).length;

  const finalAssessmentSatisfied =
    !settings.requireFinalAssessment ||
    !settings.finalAssessmentLessonId ||
    isQuizPassed(settings.finalAssessmentLessonId);

  let completedModulesCount = 0;
  const moduleProgress: ModuleProgressSummaryDto[] = [];
  for (const section of [...course.sections].sort((a, b) => a.order - b.order)) {
    const sectionTotal = section.lessons.length;
    const sectionDone = section.lessons.filter((les) => isLessonSatisfied(les)).length;
    const sectionReq = section.lessons.filter((les) =>
      requiredLessons.some((r) => r.lesson.lessonId === les.lessonId),
    );
    const targets = sectionReq.length > 0 ? sectionReq : section.lessons;
    const sectionReqDone = targets.filter((les) => isLessonSatisfied(les)).length;
    const isModDone = targets.length > 0 && sectionReqDone === targets.length;
    if (isModDone) {
      completedModulesCount += 1;
    }
    moduleProgress.push({
      sectionId: section.sectionId,
      title: section.title,
      totalLessons: sectionTotal,
      completedLessons: sectionDone,
      requiredLessons: targets.length,
      completedRequiredLessons: sectionReqDone,
      progressPercent:
        targets.length > 0 ? Math.min(100, Math.round((sectionReqDone / targets.length) * 100)) : 0,
      isCompleted: isModDone,
    });
  }

  const certificateEligible =
    requiredLessonsCount > 0 &&
    remainingRequiredLessonsCount === 0 &&
    passedMandatoryQuizzesCount === mandatoryQuizzesCount &&
    finalAssessmentSatisfied;

  return {
    progressPercent,
    completedLessonsCount,
    totalLessons,
    requiredLessonsCount,
    completedRequiredLessonsCount,
    remainingRequiredLessonsCount,
    completedModulesCount,
    totalModulesCount: course.sections.length,
    moduleProgress,
    mandatoryQuizzesCount,
    passedMandatoryQuizzesCount,
    certificateEligible,
  };
}

function generateCertificateNumber(): string {
  const year = new Date().getFullYear();
  const token = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `SS-${year}-${token}`;
}

export class LearningService {
  private notifications?: NotificationDispatcher;

  constructor(
    private readonly learningRepo: ILearningRepository,
    private readonly courseRepo: ICourseRepository,
    private readonly authRepo: IAuthRepository,
    private readonly mediaStorage: DocumentStorageProvider,
  ) {}

  public setNotifications(notifications: NotificationDispatcher): void {
    this.notifications = notifications;
  }

  private async requireEnrolledLearner(
    userId: string,
    courseId: string,
  ): Promise<StoredEnrollmentRecord> {
    const enrollment = await this.learningRepo.findEnrollment(userId, courseId);
    if (!enrollment) {
      throw new AppError(
        "Active course enrollment is required to access learning content",
        403,
        "NOT_ENROLLED",
      );
    }
    if (enrollment.status === "revoked") {
      throw new AppError("Course enrollment has been revoked", 403, "ENROLLMENT_REVOKED");
    }
    return enrollment;
  }

  private async requireOwnedTeacherCourse(
    teacherId: string,
    courseId: string,
  ): Promise<StoredCourseRecord> {
    const user = await this.authRepo.findUserById(teacherId);
    if (!user || !user.capabilities.teacher || user.teacherStatus !== "approved") {
      throw new AppError("Approved teacher capability is required", 403, "FORBIDDEN_CAPABILITY");
    }

    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }
    if (course.teacherId !== teacherId) {
      throw new AppError("You do not have permission to manage this course", 403, "FORBIDDEN");
    }
    return course;
  }

  private async buildAssessmentMaps(userId: string, courseId: string) {
    const assessments = await this.learningRepo.listCourseAssessments(courseId);
    const bestScoreByAssessmentId = new Map<string, number>();
    const passedByAssessmentId = new Map<string, boolean>();

    for (const assessment of assessments) {
      const attempts = await this.learningRepo.listUserAttempts(userId, assessment.id);
      if (attempts.length > 0) {
        bestScoreByAssessmentId.set(
          assessment.id,
          Math.max(...attempts.map((a) => a.scorePercent)),
        );
        passedByAssessmentId.set(
          assessment.id,
          attempts.some((a) => a.passed),
        );
      }
    }

    return { assessments, bestScoreByAssessmentId, passedByAssessmentId };
  }

  private async decorateEnrollmentDto(
    enrollment: StoredEnrollmentRecord,
    course?: StoredCourseRecord | null,
  ): Promise<EnrollmentDto> {
    const resolvedCourse = course ?? (await this.courseRepo.findCourseById(enrollment.courseId));
    if (!resolvedCourse) {
      return toEnrollmentDto(enrollment);
    }

    const [progressRecords, assessmentMaps] = await Promise.all([
      this.learningRepo.listCourseProgressForUser(enrollment.userId, resolvedCourse.id),
      this.buildAssessmentMaps(enrollment.userId, resolvedCourse.id),
    ]);
    const completedSet = new Set(
      progressRecords.filter((p) => p.isCompleted).map((p) => p.lessonId),
    );
    const metrics = computeCourseCompletionMetrics(
      resolvedCourse,
      completedSet,
      assessmentMaps.assessments,
      assessmentMaps.bestScoreByAssessmentId,
      assessmentMaps.passedByAssessmentId,
    );

    const resolvedLastLesson = enrollment.lastLessonId
      ? flattenCourseLessons(resolvedCourse).find(
          (item) => item.lesson.lessonId === enrollment.lastLessonId,
        )?.lesson
      : undefined;
    const lastProgress = enrollment.lastLessonId
      ? progressRecords.find((p) => p.lessonId === enrollment.lastLessonId)
      : undefined;

    return toEnrollmentDto({
      ...enrollment,
      courseLevel: resolvedCourse.level,
      totalDurationMinutes: resolvedCourse.totalDurationMinutes,
      lastLessonTitle: resolvedLastLesson?.title ?? null,
      lastLessonType: resolvedLastLesson?.type ?? null,
      lastPositionSeconds: lastProgress?.lastPositionSeconds ?? 0,
      requiredLessonsCount: metrics.requiredLessonsCount,
      completedRequiredLessonsCount: metrics.completedRequiredLessonsCount,
      remainingRequiredLessonsCount: metrics.remainingRequiredLessonsCount,
      completedModulesCount: metrics.completedModulesCount,
      totalModulesCount: metrics.totalModulesCount,
      moduleProgress: metrics.moduleProgress,
      mandatoryQuizzesCount: metrics.mandatoryQuizzesCount,
      passedMandatoryQuizzesCount: metrics.passedMandatoryQuizzesCount,
      certificateEligible: metrics.certificateEligible,
    });
  }

  private async recalculateAndMaybeIssueCertificate(
    userId: string,
    course: StoredCourseRecord,
    enrollment: StoredEnrollmentRecord,
    lastLessonId: string | null,
  ): Promise<{
    enrollment: StoredEnrollmentRecord;
    metrics: CompletionMetrics;
    certificateIssued: CertificateDto | null;
  }> {
    const [progressRecords, assessmentMaps] = await Promise.all([
      this.learningRepo.listCourseProgressForUser(userId, course.id),
      this.buildAssessmentMaps(userId, course.id),
    ]);
    const completedSet = new Set(
      progressRecords.filter((p) => p.isCompleted).map((p) => p.lessonId),
    );
    const metrics = computeCourseCompletionMetrics(
      course,
      completedSet,
      assessmentMaps.assessments,
      assessmentMaps.bestScoreByAssessmentId,
      assessmentMaps.passedByAssessmentId,
    );

    const isFullyCompleted = metrics.certificateEligible;

    let certificateId = enrollment.certificateId;
    let certificateIssued: CertificateDto | null = null;
    const now = new Date();

    if (isFullyCompleted && !certificateId) {
      const existingCert = await this.learningRepo.findCertificateByEnrollmentId(enrollment.id);
      if (existingCert) {
        certificateId = existingCert.id;
      } else {
        const learner = await this.authRepo.findUserById(userId);
        const cert = await this.learningRepo.createCertificate({
          certificateNumber: generateCertificateNumber(),
          userId,
          courseId: course.id,
          enrollmentId: enrollment.id,
          learnerNameSnapshot: learner?.fullName ?? "SkillSphere Learner",
          courseTitleSnapshot: course.title,
          instructorNameSnapshot: course.instructor?.displayName ?? "Verified Educator",
          issuedAt: now,
        });
        certificateId = cert.id;
        certificateIssued = toCertificateDto(cert);
        await this.notifications?.notifyUsers([
          {
            userId,
            type: "certificate",
            title: `Certificate unlocked: ${course.title}`,
            body: `Congratulations! Certificate ${cert.certificateNumber} is ready to download.`,
            link: `/certificates/${cert.certificateNumber}`,
          },
        ]);
      }
    }

    const updated = await this.learningRepo.updateEnrollmentProgress({
      enrollmentId: enrollment.id,
      lastLessonId: lastLessonId ?? enrollment.lastLessonId,
      completedLessonsCount: metrics.completedLessonsCount,
      totalLessonsSnapshot: metrics.totalLessons,
      progressPercent: metrics.progressPercent,
      status: isFullyCompleted ? "completed" : "active",
      completedAt: isFullyCompleted ? (enrollment.completedAt ?? now) : null,
      certificateId,
    });

    return {
      enrollment: {
        ...(updated ?? enrollment),
        requiredLessonsCount: metrics.requiredLessonsCount,
        completedRequiredLessonsCount: metrics.completedRequiredLessonsCount,
        remainingRequiredLessonsCount: metrics.remainingRequiredLessonsCount,
        completedModulesCount: metrics.completedModulesCount,
        totalModulesCount: metrics.totalModulesCount,
        mandatoryQuizzesCount: metrics.mandatoryQuizzesCount,
        passedMandatoryQuizzesCount: metrics.passedMandatoryQuizzesCount,
        certificateEligible: metrics.certificateEligible,
      },
      metrics,
      certificateIssued,
    };
  }

  public async enrollInCourse(userId: string, slugOrId: string): Promise<EnrollmentDto> {
    const user = await this.authRepo.findUserById(userId);
    if (!user || !user.capabilities.learner) {
      throw new AppError("Learner capability is required to enroll", 403, "FORBIDDEN_CAPABILITY");
    }

    const course = await this.courseRepo.findCourseBySlugOrId(slugOrId);
    if (!course || course.status !== "published") {
      throw new AppError("Published course not found", 404, "COURSE_NOT_FOUND");
    }

    const existing = await this.learningRepo.findEnrollment(userId, course.id);
    if (existing) {
      if (existing.status === "revoked") {
        throw new AppError("Course enrollment has been revoked", 403, "ENROLLMENT_REVOKED");
      }
      return this.decorateEnrollmentDto(existing, course);
    }

    if (!course.pricing.isFree || course.pricing.amount > 0) {
      throw new AppError(
        "Paid course enrollment requires checkout (coming in M8)",
        402,
        "ENROLLMENT_PAYMENT_REQUIRED",
      );
    }

    const created = await this.learningRepo.createEnrollment({
      userId,
      courseId: course.id,
      totalLessonsSnapshot: course.totalLessons,
    });
    const notificationsToSend = [
      {
        userId,
        type: "learning" as const,
        title: `Enrolled in ${course.title}`,
        body: "Start learning and track your lesson progress anytime.",
        link: `/learn/${course.slug}`,
      },
    ];
    if (course.teacherId && course.teacherId !== userId) {
      notificationsToSend.push({
        userId: course.teacherId,
        type: "learning" as const,
        title: `New learner enrolled: ${course.title}`,
        body: "A student joined your course.",
        link: `/teacher`,
      });
    }
    await this.notifications?.notifyUsers(notificationsToSend);
    return this.decorateEnrollmentDto(created, course);
  }

  public async listMyEnrollments(userId: string): Promise<EnrollmentDto[]> {
    const items = await this.learningRepo.listUserEnrollments(userId);
    return Promise.all(items.map((item) => this.decorateEnrollmentDto(item)));
  }

  public async getStudentLearningDashboard(userId: string): Promise<StudentLearningDashboardDto> {
    const [enrollments, recentProgress, recentAttempts, certificates] = await Promise.all([
      this.listMyEnrollments(userId),
      this.learningRepo.listRecentUserProgress(userId, 8),
      this.learningRepo.listRecentUserAttempts(userId, 8),
      this.listMyCertificates(userId),
    ]);

    const activeCourseIds = new Set(
      enrollments.filter((e) => e.status !== "revoked").map((e) => e.courseId),
    );
    const courseIdsToFetch = new Set<string>();
    for (const p of recentProgress) {
      if (activeCourseIds.has(p.courseId)) courseIdsToFetch.add(p.courseId);
    }
    for (const a of recentAttempts) {
      if (activeCourseIds.has(a.courseId)) courseIdsToFetch.add(a.courseId);
    }

    const courseEntries = await Promise.all(
      [...courseIdsToFetch].map(
        async (id) => [id, await this.courseRepo.findCourseById(id)] as const,
      ),
    );
    const courseMap = new Map<string, StoredCourseRecord>(
      courseEntries.filter((entry): entry is [string, StoredCourseRecord] => Boolean(entry[1])),
    );

    const recentLessons: RecentLessonActivityDto[] = [];
    for (const prog of recentProgress) {
      const course = courseMap.get(prog.courseId);
      if (!course) continue;
      for (const sec of course.sections) {
        const lesson = sec.lessons.find((l) => l.lessonId === prog.lessonId);
        if (lesson) {
          recentLessons.push({
            lessonId: lesson.lessonId,
            lessonTitle: lesson.title,
            lessonType: lesson.type,
            sectionTitle: sec.title,
            courseId: course.id,
            courseSlug: course.slug,
            courseTitle: course.title,
            isCompleted: prog.isCompleted,
            lastPositionSeconds: prog.lastPositionSeconds,
            durationMinutes: lesson.durationMinutes,
            updatedAt: prog.updatedAt.toISOString(),
          });
          break;
        }
      }
    }

    const assessmentIds = [...new Set(recentAttempts.map((a) => a.assessmentId))];
    const assessmentEntries = await Promise.all(
      assessmentIds.map(
        async (id) => [id, await this.learningRepo.findAssessmentById(id)] as const,
      ),
    );
    const assessmentMap = new Map(
      assessmentEntries.filter((e): e is [string, NonNullable<(typeof e)[1]>] => Boolean(e[1])),
    );

    const recentQuizResults: RecentQuizResultDto[] = [];
    for (const attempt of recentAttempts) {
      if (!activeCourseIds.has(attempt.courseId)) continue;
      const course = courseMap.get(attempt.courseId);
      const assessment = assessmentMap.get(attempt.assessmentId);
      if (!course || !assessment) continue;
      recentQuizResults.push({
        attemptId: attempt.id,
        assessmentId: assessment.id,
        assessmentTitle: assessment.title,
        lessonId: assessment.lessonId,
        courseId: course.id,
        courseSlug: course.slug,
        courseTitle: course.title,
        scorePercent: attempt.scorePercent,
        passingScorePercent: assessment.passingScorePercent,
        passed: attempt.passed,
        attemptNumber: attempt.attemptNumber,
        submittedAt: attempt.submittedAt.toISOString(),
      });
    }

    const activeCourseIdList = [...activeCourseIds];
    const [courseAssignmentLists, userSubmissions] = await Promise.all([
      Promise.all(activeCourseIdList.map((cid) => this.learningRepo.listCourseAssignments(cid))),
      this.learningRepo.listUserAssignmentSubmissionsForCourses(userId, activeCourseIdList),
    ]);
    const submissionByAssignmentId = new Map(userSubmissions.map((s) => [s.assignmentId, s]));
    const pendingAssignments: PendingAssignmentSummaryDto[] = [];
    for (const assignment of courseAssignmentLists.flat()) {
      const course = courseMap.get(assignment.courseId);
      if (!course) continue;
      const sub = submissionByAssignmentId.get(assignment.id);
      pendingAssignments.push({
        assignmentId: assignment.id,
        lessonId: assignment.lessonId,
        title: assignment.title,
        courseId: course.id,
        courseSlug: course.slug,
        courseTitle: course.title,
        dueAt: assignment.dueAt ? assignment.dueAt.toISOString() : null,
        maxPoints: assignment.maxPoints,
        score: sub?.score ?? null,
        status: sub?.status ?? "pending",
      });
    }
    const statusPriority: Record<PendingAssignmentSummaryDto["status"], number> = {
      needs_revision: 0,
      pending: 1,
      submitted: 2,
      graded: 3,
    };
    pendingAssignments.sort((a, b) => {
      const diff = statusPriority[a.status] - statusPriority[b.status];
      if (diff !== 0) return diff;
      if (a.dueAt && b.dueAt) return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
      if (a.dueAt) return -1;
      if (b.dueAt) return 1;
      return a.title.localeCompare(b.title);
    });

    return {
      enrollments,
      recentLessons,
      recentQuizResults,
      pendingAssignments: pendingAssignments.slice(0, 12),
      certificates,
    };
  }

  public async getCoursePlayer(
    userId: string,
    slugOrId: string,
  ): Promise<{
    course: CourseDetailDto;
    enrollment: EnrollmentDto;
    lessonProgress: LessonProgressDto[];
  }> {
    const course = await this.courseRepo.findCourseBySlugOrId(slugOrId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    const enrollment = await this.requireEnrolledLearner(userId, course.id);
    const progress = await this.learningRepo.listCourseProgressForUser(userId, course.id);
    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      course.id,
      course.ratingAverage,
      course.ratingCount,
    );

    const detail = toCourseDetailDto(course, reviewSummary, { publicView: false });
    // Keep internal moderation notes hidden from learner player
    delete detail.moderationNotes;
    delete detail.moderatedBy;
    delete detail.moderatedAt;

    return {
      course: detail,
      enrollment: await this.decorateEnrollmentDto(enrollment, course),
      lessonProgress: progress.map(toLessonProgressDto),
    };
  }

  public async getLessonMedia(
    courseId: string,
    lessonId: string,
    actorUserId?: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const course = await this.courseRepo.findCourseBySlugOrId(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    const found = flattenCourseLessons(course).find((item) => item.lesson.lessonId === lessonId);
    if (!found) {
      throw new AppError("Lesson not found", 404, "LESSON_NOT_FOUND");
    }

    const canFreePreview = found.lesson.isFreePreview && course.status === "published";
    if (!canFreePreview) {
      if (!actorUserId) {
        throw new AppError("Authentication required to access lesson media", 401, "UNAUTHORIZED");
      }
      const isTeacherOwner = course.teacherId === actorUserId;
      if (!isTeacherOwner) {
        const actor = await this.authRepo.findUserById(actorUserId);
        const isPrivileged = actor && actor.adminRole !== "none" && actor.status === "active";
        if (!isPrivileged) {
          await this.requireEnrolledLearner(actorUserId, course.id);
        }
      }
    }

    const mediaKey = found.lesson.mediaAssetKey;
    if (!mediaKey) {
      throw new AppError(
        "No downloadable media asset attached to this lesson",
        404,
        "MEDIA_NOT_FOUND",
      );
    }

    const buffer = await this.mediaStorage.readDocument(mediaKey);
    const mimeType = inferCourseMediaMimeType(mediaKey) ?? "application/octet-stream";

    return { buffer, mimeType };
  }

  public async updateLessonProgress(
    userId: string,
    courseId: string,
    lessonId: string,
    input: UpdateLessonProgressInput,
  ): Promise<{
    progress: LessonProgressDto;
    enrollment: EnrollmentDto;
    certificateIssued: CertificateDto | null;
  }> {
    const course = await this.courseRepo.findCourseBySlugOrId(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    const enrollment = await this.requireEnrolledLearner(userId, course.id);
    const targetLesson = flattenCourseLessons(course).find(
      (item) => item.lesson.lessonId === lessonId,
    );
    if (!targetLesson) {
      throw new AppError("Lesson not found in course", 404, "LESSON_NOT_FOUND");
    }

    // Automatically complete non-quiz video lessons once learner reaches >= 90% of real video duration
    const shouldAutoCompleteVideo =
      targetLesson.lesson.type === "video" &&
      Boolean(input.videoDurationSeconds && input.videoDurationSeconds > 0) &&
      input.lastPositionSeconds !== undefined &&
      input.lastPositionSeconds >= Math.floor(input.videoDurationSeconds! * 0.9);
    const effectiveMarkCompleted =
      input.markCompleted ?? (shouldAutoCompleteVideo ? true : undefined);

    // Prevent arbitrary quiz lesson completion without passing its assessment
    if (effectiveMarkCompleted && targetLesson.lesson.type === "quiz") {
      const assessment = await this.learningRepo.findAssessmentByLessonId(course.id, lessonId);
      if (assessment) {
        const attempts = await this.learningRepo.listUserAttempts(userId, assessment.id);
        if (!attempts.some((a) => a.passed)) {
          throw new AppError(
            "Pass the quiz assessment before marking this lesson complete",
            400,
            "QUIZ_PASS_REQUIRED",
          );
        }
      }
    }

    const savedProgress = await this.learningRepo.upsertLessonProgress({
      userId,
      courseId: course.id,
      enrollmentId: enrollment.id,
      lessonId,
      ...(input.lastPositionSeconds !== undefined
        ? { lastPositionSeconds: input.lastPositionSeconds }
        : {}),
      ...(input.videoDurationSeconds !== undefined
        ? { videoDurationSeconds: input.videoDurationSeconds }
        : {}),
      ...(input.watchedSecondsDelta !== undefined
        ? { watchedSecondsDelta: input.watchedSecondsDelta }
        : {}),
      ...(effectiveMarkCompleted !== undefined ? { markCompleted: effectiveMarkCompleted } : {}),
    });

    const summary = await this.recalculateAndMaybeIssueCertificate(
      userId,
      course,
      enrollment,
      lessonId,
    );

    return {
      progress: toLessonProgressDto(savedProgress),
      enrollment: await this.decorateEnrollmentDto(summary.enrollment, course),
      certificateIssued: summary.certificateIssued,
    };
  }

  public async upsertTeacherAssessment(
    teacherId: string,
    courseId: string,
    lessonId: string,
    input: UpsertAssessmentInput,
  ): Promise<TeacherAssessmentDto> {
    const course = await this.requireOwnedTeacherCourse(teacherId, courseId);
    const target = flattenCourseLessons(course).find((item) => item.lesson.lessonId === lessonId);
    if (!target) {
      throw new AppError("Lesson not found in course", 404, "LESSON_NOT_FOUND");
    }
    if (target.lesson.type !== "quiz") {
      throw new AppError(
        "Assessments can only be attached to quiz-type lessons",
        400,
        "INVALID_LESSON_TYPE",
      );
    }

    const saved = await this.learningRepo.upsertAssessment({
      courseId: course.id,
      sectionId: target.sectionId,
      lessonId,
      data: input,
    });
    return toTeacherAssessmentDto(saved);
  }

  public async getTeacherAssessment(
    teacherId: string,
    courseId: string,
    lessonId: string,
  ): Promise<TeacherAssessmentDto> {
    const course = await this.requireOwnedTeacherCourse(teacherId, courseId);
    const assessment = await this.learningRepo.findAssessmentByLessonId(course.id, lessonId);
    if (!assessment) {
      throw new AppError("Assessment not found for this lesson", 404, "ASSESSMENT_NOT_FOUND");
    }
    return toTeacherAssessmentDto(assessment);
  }

  public async getLearnerAssessment(
    userId: string,
    courseId: string,
    lessonId: string,
  ): Promise<AssessmentDto> {
    const course = await this.courseRepo.findCourseBySlugOrId(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    await this.requireEnrolledLearner(userId, course.id);
    const assessment = await this.learningRepo.findAssessmentByLessonId(course.id, lessonId);
    if (!assessment) {
      throw new AppError("Assessment not found for this lesson", 404, "ASSESSMENT_NOT_FOUND");
    }

    const attempts = await this.learningRepo.listUserAttempts(userId, assessment.id);
    return toLearnerAssessmentDto(assessment, attempts);
  }

  public async submitAssessmentAttempt(
    userId: string,
    courseId: string,
    lessonId: string,
    input: SubmitAssessmentAttemptInput,
  ): Promise<AssessmentAttemptResultDto> {
    const course = await this.courseRepo.findCourseBySlugOrId(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    const enrollment = await this.requireEnrolledLearner(userId, course.id);
    const assessment = await this.learningRepo.findAssessmentByLessonId(course.id, lessonId);
    if (!assessment) {
      throw new AppError("Assessment not found for this lesson", 404, "ASSESSMENT_NOT_FOUND");
    }

    const priorAttempts = await this.learningRepo.listUserAttempts(userId, assessment.id);
    if (assessment.maxAttempts !== null && priorAttempts.length >= assessment.maxAttempts) {
      throw new AppError(
        `Maximum attempts (${assessment.maxAttempts}) reached for this assessment`,
        400,
        "MAX_ATTEMPTS_EXCEEDED",
      );
    }

    const answerMap = new Map<
      string,
      {
        selectedOptionIndex?: number;
        selectedOptionIndices?: number[];
        shortAnswerText?: string;
      }
    >();
    for (const ans of input.answers) {
      answerMap.set(ans.questionId, ans);
    }

    const normalizeText = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
    let correctCount = 0;
    const feedback: AssessmentAttemptFeedbackDto[] = assessment.questions.map((q) => {
      const qType = q.type ?? "single_choice";
      const ans = answerMap.get(q.questionId);
      const selected = ans?.selectedOptionIndex ?? -1;

      if (qType === "multiple_select") {
        const expectedSet = [...new Set(q.correctOptionIndices ?? [q.correctOptionIndex])].sort(
          (a, b) => a - b,
        );
        const givenSet = [...new Set(ans?.selectedOptionIndices ?? [])].sort((a, b) => a - b);
        const isCorrect =
          expectedSet.length > 0 &&
          expectedSet.length === givenSet.length &&
          expectedSet.every((val, idx) => givenSet[idx] === val);
        if (isCorrect) correctCount += 1;
        return {
          questionId: q.questionId,
          type: qType,
          selectedOptionIndex: givenSet[0] ?? -1,
          selectedOptionIndices: givenSet,
          isCorrect,
          correctOptionIndex: expectedSet[0] ?? 0,
          correctOptionIndices: expectedSet,
          ...(q.explanation ? { explanation: q.explanation } : {}),
        };
      }

      if (qType === "short_answer") {
        const givenText = (ans?.shortAnswerText ?? "").trim();
        const accepted = (q.acceptedAnswers ?? []).map((a) => a.trim()).filter(Boolean);
        const normalizedGiven = normalizeText(givenText);
        const isCorrect =
          normalizedGiven.length > 0 &&
          accepted.some((candidate) => normalizeText(candidate) === normalizedGiven);
        if (isCorrect) correctCount += 1;
        return {
          questionId: q.questionId,
          type: qType,
          selectedOptionIndex: -1,
          shortAnswerText: givenText,
          isCorrect,
          correctOptionIndex: 0,
          acceptedAnswers: accepted,
          ...(q.explanation ? { explanation: q.explanation } : {}),
        };
      }

      const isCorrect = selected === q.correctOptionIndex;
      if (isCorrect) correctCount += 1;
      return {
        questionId: q.questionId,
        type: qType,
        selectedOptionIndex: selected,
        isCorrect,
        correctOptionIndex: q.correctOptionIndex,
        ...(q.explanation ? { explanation: q.explanation } : {}),
      };
    });

    const totalQuestions = assessment.questions.length;
    const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const passed = scorePercent >= assessment.passingScorePercent;

    const now = new Date();
    const startedAt = input.startedAt ? new Date(input.startedAt) : null;
    const computedDuration =
      typeof input.durationSeconds === "number"
        ? input.durationSeconds
        : startedAt
          ? Math.max(0, Math.round((now.getTime() - startedAt.getTime()) / 1000))
          : null;
    const timedOut =
      typeof assessment.timeLimitMinutes === "number" &&
      assessment.timeLimitMinutes > 0 &&
      typeof computedDuration === "number" &&
      computedDuration > assessment.timeLimitMinutes * 60 + 15;

    const attempt = await this.learningRepo.createAttempt({
      userId,
      courseId: course.id,
      assessmentId: assessment.id,
      attemptNumber: priorAttempts.length + 1,
      answers: input.answers.map((ans) => ({
        questionId: ans.questionId,
        ...(typeof ans.selectedOptionIndex === "number"
          ? { selectedOptionIndex: ans.selectedOptionIndex }
          : {}),
        ...(ans.selectedOptionIndices ? { selectedOptionIndices: ans.selectedOptionIndices } : {}),
        ...(typeof ans.shortAnswerText === "string"
          ? { shortAnswerText: ans.shortAnswerText }
          : {}),
      })),
      scorePercent,
      passed,
      startedAt,
      durationSeconds: computedDuration,
      timedOut,
      submittedAt: now,
    });

    if (passed) {
      await this.learningRepo.upsertLessonProgress({
        userId,
        courseId: course.id,
        enrollmentId: enrollment.id,
        lessonId,
        markCompleted: true,
      });
    } else {
      await this.notifications?.notifyUsers([
        {
          userId,
          type: "learning",
          title: `Quiz attempt recorded (${scorePercent}%)`,
          body: `Score ${scorePercent}% did not reach the ${assessment.passingScorePercent}% passing threshold for ${assessment.title}. Review feedback and retry.`,
          link: `/learn/${course.slug}?lesson=${lessonId}`,
        },
      ]);
    }

    const summary = await this.recalculateAndMaybeIssueCertificate(
      userId,
      course,
      enrollment,
      lessonId,
    );

    return {
      id: attempt.id,
      assessmentId: attempt.assessmentId,
      userId: attempt.userId,
      courseId: attempt.courseId,
      attemptNumber: attempt.attemptNumber,
      scorePercent: attempt.scorePercent,
      passed: attempt.passed,
      passingScorePercent: assessment.passingScorePercent,
      durationSeconds: attempt.durationSeconds,
      timedOut: attempt.timedOut,
      submittedAt: attempt.submittedAt.toISOString(),
      feedback,
      enrollment: await this.decorateEnrollmentDto(summary.enrollment, course),
      certificateIssued: summary.certificateIssued,
    };
  }

  public async getCourseEngagement(
    teacherId: string,
    courseId: string,
  ): Promise<TeacherCourseEngagementDto> {
    const course = await this.requireOwnedTeacherCourse(teacherId, courseId);
    const [enrollments, allProgress, assessments, allAttempts] = await Promise.all([
      this.learningRepo.listCourseEnrollments(course.id),
      this.learningRepo.listAllCourseProgressForCourse(course.id),
      this.learningRepo.listCourseAssessments(course.id),
      this.learningRepo.listCourseAttempts(course.id),
    ]);

    const enrolledCount = enrollments.length;
    const completedCount = enrollments.filter((e) => e.status === "completed").length;
    const averageCompletionPercent =
      enrolledCount > 0
        ? Math.round(enrollments.reduce((sum, e) => sum + e.progressPercent, 0) / enrolledCount)
        : 0;

    const flatLessons = flattenCourseLessons(course);
    const lessonCompletionCounts = new Map<string, number>();
    for (const p of allProgress) {
      if (p.isCompleted) {
        lessonCompletionCounts.set(p.lessonId, (lessonCompletionCounts.get(p.lessonId) ?? 0) + 1);
      }
    }

    const lessonCompletionBreakdown = flatLessons.map(({ lesson }) => ({
      lessonId: lesson.lessonId,
      title: lesson.title,
      completedCount: lessonCompletionCounts.get(lesson.lessonId) ?? 0,
    }));

    const lessonTitleMap = new Map(
      flatLessons.map(({ lesson }) => [lesson.lessonId, lesson.title]),
    );
    const quizPassRates = assessments.map((assessment) => {
      const relevant = allAttempts.filter((a) => a.assessmentId === assessment.id);
      const totalAttempts = relevant.length;
      const passedAttempts = relevant.filter((a) => a.passed).length;
      return {
        lessonId: assessment.lessonId,
        title: lessonTitleMap.get(assessment.lessonId) ?? assessment.title,
        totalAttempts,
        passedAttempts,
        passRatePercent: totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 100) : 0,
      };
    });

    return {
      courseId: course.id,
      courseTitle: course.title,
      enrolledCount,
      completedCount,
      averageCompletionPercent,
      lessonCompletionBreakdown,
      quizPassRates,
    };
  }

  public async listMyCertificates(userId: string): Promise<CertificateDto[]> {
    const certs = await this.learningRepo.listUserCertificates(userId);
    return certs.map(toCertificateDto);
  }

  public async verifyCertificate(certificateNumber: string): Promise<CertificateVerificationDto> {
    const cert = await this.learningRepo.findCertificateByNumber(certificateNumber);
    if (!cert) {
      throw new AppError("Certificate not found", 404, "CERTIFICATE_NOT_FOUND");
    }
    return toCertificateVerificationDto(cert);
  }

  public async getCertificatePdf(
    certificateNumber: string,
  ): Promise<{ filename: string; buffer: Buffer }> {
    const cert = await this.learningRepo.findCertificateByNumber(certificateNumber);
    if (!cert) {
      throw new AppError("Certificate not found", 404, "CERTIFICATE_NOT_FOUND");
    }
    if (!cert.isValid) {
      throw new AppError(
        "This certificate has been revoked and can no longer be downloaded.",
        403,
        "CERTIFICATE_REVOKED",
      );
    }
    const buffer = buildCertificatePdfBuffer({
      certificateNumber: cert.certificateNumber,
      learnerName: cert.learnerNameSnapshot,
      courseTitle: cert.courseTitleSnapshot,
      instructorName: cert.instructorNameSnapshot,
      issuedAt: cert.issuedAt,
      isValid: cert.isValid,
    });
    return {
      filename: `SkillSphere-Certificate-${cert.certificateNumber}.pdf`,
      buffer,
    };
  }

  public async upsertTeacherAssignment(
    teacherId: string,
    courseId: string,
    lessonId: string,
    input: UpsertAssignmentInput,
  ): Promise<AssignmentDto> {
    const course = await this.requireOwnedTeacherCourse(teacherId, courseId);
    const target = flattenCourseLessons(course).find((item) => item.lesson.lessonId === lessonId);
    if (!target) {
      throw new AppError("Lesson not found in course", 404, "LESSON_NOT_FOUND");
    }
    if (target.lesson.type !== "assignment") {
      throw new AppError(
        "Assignments can only be configured for assignment-type lessons",
        400,
        "INVALID_LESSON_TYPE",
      );
    }

    const saved = await this.learningRepo.upsertAssignment({
      courseId: course.id,
      sectionId: target.sectionId,
      lessonId,
      data: input,
    });
    return toAssignmentDto(saved);
  }

  public async getTeacherAssignment(
    teacherId: string,
    courseId: string,
    lessonId: string,
  ): Promise<AssignmentDto> {
    const course = await this.requireOwnedTeacherCourse(teacherId, courseId);
    const assignment = await this.learningRepo.findAssignmentByLessonId(course.id, lessonId);
    if (!assignment) {
      throw new AppError("Assignment not found for this lesson", 404, "ASSIGNMENT_NOT_FOUND");
    }
    return toAssignmentDto(assignment);
  }

  public async getLearnerAssignment(
    userId: string,
    courseId: string,
    lessonId: string,
  ): Promise<LearnerAssignmentViewDto> {
    const course = await this.courseRepo.findCourseBySlugOrId(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }
    await this.requireEnrolledLearner(userId, course.id);
    const assignment = await this.learningRepo.findAssignmentByLessonId(course.id, lessonId);
    if (!assignment) {
      throw new AppError("Assignment not found for this lesson", 404, "ASSIGNMENT_NOT_FOUND");
    }
    const mySubmission = await this.learningRepo.findUserAssignmentSubmission(
      userId,
      assignment.id,
    );
    return {
      assignment: toAssignmentDto(assignment),
      mySubmission: mySubmission
        ? toAssignmentSubmissionDto(mySubmission, {
            assignmentTitle: assignment.title,
            maxPoints: assignment.maxPoints,
          })
        : null,
    };
  }

  public async submitLearnerAssignment(
    userId: string,
    courseId: string,
    lessonId: string,
    input: {
      textResponse: string;
      file?: { originalname: string; mimetype: string; size: number; buffer: Buffer };
    },
  ): Promise<AssignmentSubmissionDto> {
    const course = await this.courseRepo.findCourseBySlugOrId(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }
    const enrollment = await this.requireEnrolledLearner(userId, course.id);
    const assignment = await this.learningRepo.findAssignmentByLessonId(course.id, lessonId);
    if (!assignment) {
      throw new AppError("Assignment not found for this lesson", 404, "ASSIGNMENT_NOT_FOUND");
    }

    const existing = await this.learningRepo.findUserAssignmentSubmission(userId, assignment.id);
    if (existing && existing.status === "graded") {
      throw new AppError(
        "This assignment has already been graded and locked.",
        400,
        "ASSIGNMENT_ALREADY_GRADED",
      );
    }

    const trimmedText = assignment.allowTextSubmission ? input.textResponse.trim() : "";
    let attachmentStorageKey = existing?.attachmentStorageKey ?? null;
    let attachmentFilename = existing?.attachmentFilename ?? null;
    let attachmentMimeType = existing?.attachmentMimeType ?? null;

    if (input.file) {
      if (!assignment.allowFileUpload) {
        throw new AppError(
          "File uploads are disabled for this assignment",
          400,
          "FILE_UPLOAD_DISABLED",
        );
      }
      const validated = validateUploadedAssignmentFile(input.file);
      const nextKey = await this.mediaStorage.saveDocument({
        buffer: input.file.buffer,
        extension: validated.extension,
      });
      if (attachmentStorageKey) {
        await this.mediaStorage.deleteDocument(attachmentStorageKey);
      }
      attachmentStorageKey = nextKey;
      attachmentFilename = validated.sanitizedOriginalName;
      attachmentMimeType = validated.detectedMimeType;
    }

    if (!trimmedText && !attachmentStorageKey) {
      throw new AppError(
        "Provide a written response or upload a valid file before submitting",
        400,
        "EMPTY_SUBMISSION",
      );
    }

    const saved = await this.learningRepo.upsertAssignmentSubmission({
      courseId: course.id,
      assignmentId: assignment.id,
      lessonId,
      userId,
      enrollmentId: enrollment.id,
      textResponse: trimmedText,
      attachmentStorageKey,
      attachmentFilename,
      attachmentMimeType,
      submittedAt: new Date(),
    });

    await this.learningRepo.upsertLessonProgress({
      userId,
      courseId: course.id,
      enrollmentId: enrollment.id,
      lessonId,
      markCompleted: false,
    });

    const student = await this.authRepo.findUserById(userId);
    await this.notifications?.notifyUsers([
      {
        userId: course.teacherId,
        type: "learning",
        title: `New assignment submission: ${assignment.title}`,
        body: `${student?.fullName ?? "A learner"} submitted ${assignment.title} in ${course.title}.`,
        link: "/teacher?tab=assignments",
      },
    ]);

    return toAssignmentSubmissionDto(saved, {
      assignmentTitle: assignment.title,
      maxPoints: assignment.maxPoints,
    });
  }

  public async getLearnerAssignmentAttachment(
    userId: string,
    courseId: string,
    lessonId: string,
  ): Promise<{ buffer: Buffer; mimeType: string; filename: string }> {
    const course = await this.courseRepo.findCourseBySlugOrId(courseId);
    if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await this.requireEnrolledLearner(userId, course.id);
    const assignment = await this.learningRepo.findAssignmentByLessonId(course.id, lessonId);
    if (!assignment) {
      throw new AppError("Assignment not found for this lesson", 404, "ASSIGNMENT_NOT_FOUND");
    }
    const submission = await this.learningRepo.findUserAssignmentSubmission(userId, assignment.id);
    if (!submission || !submission.attachmentStorageKey) {
      throw new AppError("Assignment attachment not found", 404, "ATTACHMENT_NOT_FOUND");
    }
    const buffer = await this.mediaStorage.readDocument(submission.attachmentStorageKey);
    return {
      buffer,
      mimeType:
        submission.attachmentMimeType ??
        inferCourseMediaMimeType(submission.attachmentStorageKey) ??
        "application/octet-stream",
      filename: submission.attachmentFilename ?? "assignment-attachment",
    };
  }

  public async listTeacherAssignmentSubmissions(
    teacherId: string,
    courseId: string,
  ): Promise<AssignmentSubmissionDto[]> {
    const course = await this.requireOwnedTeacherCourse(teacherId, courseId);
    const [assignments, submissions] = await Promise.all([
      this.learningRepo.listCourseAssignments(course.id),
      this.learningRepo.listCourseAssignmentSubmissions(course.id),
    ]);
    const assignmentMap = new Map(assignments.map((a) => [a.id, a]));
    const userIds = [...new Set(submissions.map((s) => s.userId))];
    const userPairs = await Promise.all(
      userIds.map(async (uid) => [uid, await this.authRepo.findUserById(uid)] as const),
    );
    const userMap = new Map(userPairs);

    return submissions.map((s) => {
      const assignment = assignmentMap.get(s.assignmentId);
      const student = userMap.get(s.userId);
      return toAssignmentSubmissionDto(s, {
        ...(student?.fullName ? { studentName: student.fullName } : {}),
        ...(student?.email ? { studentEmail: student.email } : {}),
        ...(assignment?.title ? { assignmentTitle: assignment.title } : {}),
        ...(typeof assignment?.maxPoints === "number" ? { maxPoints: assignment.maxPoints } : {}),
      });
    });
  }

  public async gradeTeacherAssignmentSubmission(
    teacherId: string,
    courseId: string,
    submissionId: string,
    input: GradeAssignmentSubmissionInput,
  ): Promise<AssignmentSubmissionDto> {
    const course = await this.requireOwnedTeacherCourse(teacherId, courseId);
    const submission = await this.learningRepo.findAssignmentSubmissionById(submissionId);
    if (!submission || submission.courseId !== course.id) {
      throw new AppError("Assignment submission not found", 404, "SUBMISSION_NOT_FOUND");
    }

    const assignment = await this.learningRepo.findAssignmentById(submission.assignmentId);
    if (!assignment) {
      throw new AppError("Assignment not found", 404, "ASSIGNMENT_NOT_FOUND");
    }

    if (typeof input.score === "number" && input.score > assignment.maxPoints) {
      throw new AppError(
        `Score cannot exceed max points (${assignment.maxPoints})`,
        400,
        "INVALID_SCORE",
      );
    }

    const updated = await this.learningRepo.gradeAssignmentSubmission({
      submissionId: submission.id,
      status: input.status,
      score: input.status === "graded" ? (input.score ?? null) : null,
      feedback: input.feedback ?? "",
      gradedBy: teacherId,
      gradedAt: new Date(),
    });
    if (!updated) {
      throw new AppError("Assignment submission not found", 404, "SUBMISSION_NOT_FOUND");
    }

    const enrollment = await this.learningRepo.findEnrollment(submission.userId, course.id);
    if (enrollment) {
      await this.learningRepo.upsertLessonProgress({
        userId: submission.userId,
        courseId: course.id,
        enrollmentId: enrollment.id,
        lessonId: submission.lessonId,
        markCompleted: input.status === "graded",
      });
      await this.recalculateAndMaybeIssueCertificate(
        submission.userId,
        course,
        enrollment,
        submission.lessonId,
      );
    }

    await this.notifications?.notifyUsers([
      {
        userId: submission.userId,
        type: "learning",
        title:
          input.status === "graded"
            ? `Assignment graded: ${assignment.title}`
            : `Revision requested: ${assignment.title}`,
        body:
          input.status === "graded"
            ? `Your submission received ${updated.score ?? 0}/${assignment.maxPoints} points.`
            : "Your instructor requested revisions on your submission. Review feedback and resubmit.",
        link: `/learn/${course.slug}?lesson=${submission.lessonId}`,
      },
    ]);

    const student = await this.authRepo.findUserById(submission.userId);
    return toAssignmentSubmissionDto(updated, {
      ...(student?.fullName ? { studentName: student.fullName } : {}),
      ...(student?.email ? { studentEmail: student.email } : {}),
      assignmentTitle: assignment.title,
      maxPoints: assignment.maxPoints,
    });
  }

  public async getTeacherAssignmentSubmissionAttachment(
    teacherId: string,
    courseId: string,
    submissionId: string,
  ): Promise<{ buffer: Buffer; mimeType: string; filename: string }> {
    const course = await this.requireOwnedTeacherCourse(teacherId, courseId);
    const submission = await this.learningRepo.findAssignmentSubmissionById(submissionId);
    if (!submission || submission.courseId !== course.id || !submission.attachmentStorageKey) {
      throw new AppError("Submission attachment not found", 404, "ATTACHMENT_NOT_FOUND");
    }
    const buffer = await this.mediaStorage.readDocument(submission.attachmentStorageKey);
    return {
      buffer,
      mimeType:
        submission.attachmentMimeType ??
        inferCourseMediaMimeType(submission.attachmentStorageKey) ??
        "application/octet-stream",
      filename: submission.attachmentFilename ?? "submission-attachment",
    };
  }
}
