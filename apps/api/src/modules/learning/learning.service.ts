import crypto from "node:crypto";
import type {
  AssessmentAttemptFeedbackDto,
  AssessmentAttemptResultDto,
  AssessmentDto,
  CertificateDto,
  CertificateVerificationDto,
  CourseDetailDto,
  EnrollmentDto,
  LessonProgressDto,
  TeacherAssessmentDto,
  TeacherCourseEngagementDto,
} from "@skillsphere/shared-types";
import type {
  SubmitAssessmentAttemptInput,
  UpdateLessonProgressInput,
  UpsertAssessmentInput,
} from "@skillsphere/validation";
import { AppError } from "../../utils/appError.js";
import type { DocumentStorageProvider } from "../../utils/documentStorage.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import {
  type ICourseRepository,
  type StoredCourseRecord,
  toCourseDetailDto,
} from "../courses/course.repository.js";
import {
  type ILearningRepository,
  type StoredEnrollmentRecord,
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

function generateCertificateNumber(): string {
  const year = new Date().getFullYear();
  const token = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `SS-${year}-${token}`;
}

export class LearningService {
  constructor(
    private readonly learningRepo: ILearningRepository,
    private readonly courseRepo: ICourseRepository,
    private readonly authRepo: IAuthRepository,
    private readonly mediaStorage: DocumentStorageProvider,
  ) {}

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

  private async recalculateAndMaybeIssueCertificate(
    userId: string,
    course: StoredCourseRecord,
    enrollment: StoredEnrollmentRecord,
    lastLessonId: string | null,
  ): Promise<{
    enrollment: StoredEnrollmentRecord;
    certificateIssued: CertificateDto | null;
  }> {
    const allLessons = flattenCourseLessons(course);
    const totalLessons = allLessons.length;
    const progressRecords = await this.learningRepo.listCourseProgressForUser(userId, course.id);
    const completedSet = new Set(
      progressRecords.filter((p) => p.isCompleted).map((p) => p.lessonId),
    );
    const completedLessonsCount = allLessons.filter((item) =>
      completedSet.has(item.lesson.lessonId),
    ).length;

    const progressPercent =
      totalLessons > 0
        ? Math.min(100, Math.round((completedLessonsCount / totalLessons) * 100))
        : 0;

    // Also verify all configured assessments on the course are passed before 100% completion
    const assessments = await this.learningRepo.listCourseAssessments(course.id);
    let allAssessmentsPassed = true;
    for (const assessment of assessments) {
      const attempts = await this.learningRepo.listUserAttempts(userId, assessment.id);
      if (!attempts.some((a) => a.passed)) {
        allAssessmentsPassed = false;
        break;
      }
    }

    const isFullyCompleted =
      totalLessons > 0 && completedLessonsCount === totalLessons && allAssessmentsPassed;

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
      }
    }

    const updated = await this.learningRepo.updateEnrollmentProgress({
      enrollmentId: enrollment.id,
      lastLessonId: lastLessonId ?? enrollment.lastLessonId,
      completedLessonsCount,
      totalLessonsSnapshot: totalLessons,
      progressPercent,
      status: isFullyCompleted ? "completed" : "active",
      completedAt: isFullyCompleted ? (enrollment.completedAt ?? now) : null,
      certificateId,
    });

    return {
      enrollment: updated ?? enrollment,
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
      return toEnrollmentDto(existing);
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
    return toEnrollmentDto(created);
  }

  public async listMyEnrollments(userId: string): Promise<EnrollmentDto[]> {
    const items = await this.learningRepo.listUserEnrollments(userId);
    return items.map(toEnrollmentDto);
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
      enrollment: toEnrollmentDto(enrollment),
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
      await this.requireEnrolledLearner(actorUserId, course.id);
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
    const lower = mediaKey.toLowerCase();
    const mimeType = lower.endsWith(".mp4")
      ? "video/mp4"
      : lower.endsWith(".pdf")
        ? "application/pdf"
        : lower.endsWith(".png")
          ? "image/png"
          : lower.endsWith(".webp")
            ? "image/webp"
            : "application/octet-stream";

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

    // Prevent arbitrary quiz lesson completion without passing its assessment
    if (input.markCompleted && targetLesson.lesson.type === "quiz") {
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
      ...(input.watchedSecondsDelta !== undefined
        ? { watchedSecondsDelta: input.watchedSecondsDelta }
        : {}),
      ...(input.markCompleted !== undefined ? { markCompleted: input.markCompleted } : {}),
    });

    const summary = await this.recalculateAndMaybeIssueCertificate(
      userId,
      course,
      enrollment,
      lessonId,
    );

    return {
      progress: toLessonProgressDto(savedProgress),
      enrollment: toEnrollmentDto(summary.enrollment),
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

    const answerMap = new Map<string, number>();
    for (const ans of input.answers) {
      answerMap.set(ans.questionId, ans.selectedOptionIndex);
    }

    let correctCount = 0;
    const feedback: AssessmentAttemptFeedbackDto[] = assessment.questions.map((q) => {
      const selected = answerMap.get(q.questionId) ?? -1;
      const isCorrect = selected === q.correctOptionIndex;
      if (isCorrect) correctCount += 1;
      return {
        questionId: q.questionId,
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
    const attempt = await this.learningRepo.createAttempt({
      userId,
      courseId: course.id,
      assessmentId: assessment.id,
      attemptNumber: priorAttempts.length + 1,
      answers: input.answers,
      scorePercent,
      passed,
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
      submittedAt: attempt.submittedAt.toISOString(),
      feedback,
      enrollment: toEnrollmentDto(summary.enrollment),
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
}
