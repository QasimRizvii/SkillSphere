import crypto from "node:crypto";
import { COURSE_ENDPOINTS } from "@skillsphere/api-contracts";
import type {
  AssessmentDto,
  AssignmentDto,
  AssignmentSubmissionDto,
  AssignmentSubmissionStatus,
  CertificateDto,
  CertificateVerificationDto,
  CourseLevel,
  EnrollmentDto,
  EnrollmentStatus,
  LessonProgressDto,
  LessonType,
  ModuleProgressSummaryDto,
  QuizQuestionType,
  TeacherAssessmentDto,
} from "@skillsphere/shared-types";
import type { UpsertAssessmentInput, UpsertAssignmentInput } from "@skillsphere/validation";
import mongoose from "mongoose";
import {
  AssessmentAttemptModel,
  AssessmentModel,
  AssignmentModel,
  AssignmentSubmissionModel,
  CertificateModel,
  CourseModel,
  EnrollmentModel,
  LearningProgressModel,
  type StoredAssessmentQuestion,
  type StoredAttemptAnswer,
} from "../../database/models/index.js";
import { type ICourseRepository, InMemoryCourseRepository } from "../courses/course.repository.js";

export interface StoredEnrollmentRecord {
  id: string;
  userId: string;
  courseId: string;
  courseTitle?: string;
  courseSlug?: string;
  categoryName?: string;
  instructorName?: string;
  thumbnailUrl?: string | null;
  courseLevel?: CourseLevel;
  totalDurationMinutes?: number;
  status: EnrollmentStatus;
  enrolledAt: Date;
  lastAccessedAt: Date;
  lastLessonId: string | null;
  lastLessonTitle?: string | null;
  lastLessonType?: LessonType | null;
  lastPositionSeconds?: number;
  progressPercent: number;
  completedLessonsCount: number;
  totalLessonsSnapshot: number;
  requiredLessonsCount?: number;
  completedRequiredLessonsCount?: number;
  remainingRequiredLessonsCount?: number;
  completedModulesCount?: number;
  totalModulesCount?: number;
  moduleProgress?: ModuleProgressSummaryDto[];
  mandatoryQuizzesCount?: number;
  passedMandatoryQuizzesCount?: number;
  certificateEligible?: boolean;
  completedAt: Date | null;
  certificateId: string | null;
  certificateNumber?: string | null;
}

export interface StoredLessonProgressRecord {
  id: string;
  userId: string;
  courseId: string;
  enrollmentId: string;
  lessonId: string;
  isCompleted: boolean;
  lastPositionSeconds: number;
  videoDurationSeconds?: number | null;
  watchPercent?: number;
  totalWatchedSeconds: number;
  startedAt?: Date | null;
  completedAt: Date | null;
  updatedAt: Date;
}

export interface StoredAssessmentRecord {
  id: string;
  courseId: string;
  sectionId: string;
  lessonId: string;
  title: string;
  description: string;
  passingScorePercent: number;
  maxAttempts: number | null;
  timeLimitMinutes: number | null;
  questions: StoredAssessmentQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredAssessmentAttemptRecord {
  id: string;
  userId: string;
  courseId: string;
  assessmentId: string;
  attemptNumber: number;
  answers: StoredAttemptAnswer[];
  scorePercent: number;
  passed: boolean;
  startedAt: Date | null;
  durationSeconds: number | null;
  timedOut: boolean;
  submittedAt: Date;
}

export interface StoredAssignmentRecord {
  id: string;
  courseId: string;
  sectionId: string;
  lessonId: string;
  title: string;
  instructions: string;
  dueAt: Date | null;
  maxPoints: number;
  allowFileUpload: boolean;
  allowTextSubmission: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredAssignmentSubmissionRecord {
  id: string;
  courseId: string;
  assignmentId: string;
  lessonId: string;
  userId: string;
  enrollmentId: string;
  textResponse: string;
  attachmentStorageKey: string | null;
  attachmentFilename: string | null;
  attachmentMimeType: string | null;
  status: AssignmentSubmissionStatus;
  score: number | null;
  feedback: string;
  gradedBy: string | null;
  submittedAt: Date;
  gradedAt: Date | null;
}

export interface StoredCertificateRecord {
  id: string;
  certificateNumber: string;
  userId: string;
  courseId: string;
  courseSlug?: string;
  enrollmentId: string;
  learnerNameSnapshot: string;
  courseTitleSnapshot: string;
  instructorNameSnapshot: string;
  issuedAt: Date;
  isValid: boolean;
  revokedAt?: Date | null;
  revocationReason?: string | null;
}

export function toEnrollmentDto(record: StoredEnrollmentRecord): EnrollmentDto {
  return {
    id: record.id,
    userId: record.userId,
    courseId: record.courseId,
    ...(record.courseTitle ? { courseTitle: record.courseTitle } : {}),
    ...(record.courseSlug ? { courseSlug: record.courseSlug } : {}),
    ...(record.categoryName ? { categoryName: record.categoryName } : {}),
    ...(record.instructorName ? { instructorName: record.instructorName } : {}),
    ...(record.thumbnailUrl !== undefined ? { thumbnailUrl: record.thumbnailUrl } : {}),
    ...(record.courseLevel ? { courseLevel: record.courseLevel } : {}),
    ...(record.totalDurationMinutes !== undefined
      ? { totalDurationMinutes: record.totalDurationMinutes }
      : {}),
    status: record.status,
    enrolledAt: record.enrolledAt.toISOString(),
    lastAccessedAt: record.lastAccessedAt.toISOString(),
    lastLessonId: record.lastLessonId,
    ...(record.lastLessonTitle !== undefined ? { lastLessonTitle: record.lastLessonTitle } : {}),
    ...(record.lastLessonType !== undefined ? { lastLessonType: record.lastLessonType } : {}),
    ...(record.lastPositionSeconds !== undefined
      ? { lastPositionSeconds: record.lastPositionSeconds }
      : {}),
    progressPercent: record.progressPercent,
    completedLessonsCount: record.completedLessonsCount,
    totalLessonsSnapshot: record.totalLessonsSnapshot,
    ...(record.requiredLessonsCount !== undefined
      ? { requiredLessonsCount: record.requiredLessonsCount }
      : {}),
    ...(record.completedRequiredLessonsCount !== undefined
      ? { completedRequiredLessonsCount: record.completedRequiredLessonsCount }
      : {}),
    ...(record.remainingRequiredLessonsCount !== undefined
      ? { remainingRequiredLessonsCount: record.remainingRequiredLessonsCount }
      : {}),
    ...(record.completedModulesCount !== undefined
      ? { completedModulesCount: record.completedModulesCount }
      : {}),
    ...(record.totalModulesCount !== undefined
      ? { totalModulesCount: record.totalModulesCount }
      : {}),
    ...(record.moduleProgress !== undefined ? { moduleProgress: record.moduleProgress } : {}),
    ...(record.mandatoryQuizzesCount !== undefined
      ? { mandatoryQuizzesCount: record.mandatoryQuizzesCount }
      : {}),
    ...(record.passedMandatoryQuizzesCount !== undefined
      ? { passedMandatoryQuizzesCount: record.passedMandatoryQuizzesCount }
      : {}),
    ...(record.certificateEligible !== undefined
      ? { certificateEligible: record.certificateEligible }
      : {}),
    completedAt: record.completedAt ? record.completedAt.toISOString() : null,
    certificateId: record.certificateId,
    ...(record.certificateNumber !== undefined
      ? { certificateNumber: record.certificateNumber }
      : {}),
  };
}

export function toLessonProgressDto(record: StoredLessonProgressRecord): LessonProgressDto {
  return {
    id: record.id,
    userId: record.userId,
    courseId: record.courseId,
    enrollmentId: record.enrollmentId,
    lessonId: record.lessonId,
    isCompleted: record.isCompleted,
    lastPositionSeconds: record.lastPositionSeconds,
    videoDurationSeconds: record.videoDurationSeconds ?? null,
    watchPercent: record.watchPercent ?? (record.isCompleted ? 100 : 0),
    totalWatchedSeconds: record.totalWatchedSeconds,
    startedAt: record.startedAt ? record.startedAt.toISOString() : null,
    completedAt: record.completedAt ? record.completedAt.toISOString() : null,
    updatedAt: record.updatedAt.toISOString(),
  };
}

function computeWatchPercent(
  isCompleted: boolean,
  lastPositionSeconds: number,
  videoDurationSeconds: number | null,
): number {
  if (isCompleted) return 100;
  if (!videoDurationSeconds || videoDurationSeconds <= 0) return 0;
  return Math.min(100, Math.round((lastPositionSeconds / videoDurationSeconds) * 100));
}

function mapMongoProgressDoc(doc: {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  courseId: mongoose.Types.ObjectId;
  enrollmentId: mongoose.Types.ObjectId;
  lessonId: string;
  isCompleted: boolean;
  lastPositionSeconds: number;
  videoDurationSeconds?: number | null;
  watchPercent?: number;
  totalWatchedSeconds: number;
  startedAt?: Date | null;
  completedAt: Date | null;
  updatedAt: Date;
}): StoredLessonProgressRecord {
  const duration = doc.videoDurationSeconds ?? null;
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    courseId: doc.courseId.toString(),
    enrollmentId: doc.enrollmentId.toString(),
    lessonId: doc.lessonId,
    isCompleted: doc.isCompleted,
    lastPositionSeconds: doc.lastPositionSeconds,
    videoDurationSeconds: duration,
    watchPercent:
      doc.watchPercent ?? computeWatchPercent(doc.isCompleted, doc.lastPositionSeconds, duration),
    totalWatchedSeconds: doc.totalWatchedSeconds,
    startedAt: doc.startedAt ?? doc.updatedAt,
    completedAt: doc.completedAt,
    updatedAt: doc.updatedAt,
  };
}

function normalizeQuestionType(rawType?: string): QuizQuestionType {
  if (
    rawType === "multiple_select" ||
    rawType === "true_false" ||
    rawType === "short_answer" ||
    rawType === "single_choice"
  ) {
    return rawType;
  }
  return "single_choice";
}

function normalizeStoredQuestions(
  questions: Array<{
    questionId?: string;
    type?: QuizQuestionType;
    prompt: string;
    options?: string[];
    correctOptionIndex?: number;
    correctOptionIndices?: number[];
    acceptedAnswers?: string[];
    explanation?: string;
  }>,
): StoredAssessmentQuestion[] {
  return questions.map((q) => {
    const qType = normalizeQuestionType(q.type);
    const options =
      qType === "true_false"
        ? q.options && q.options.length === 2
          ? [...q.options]
          : ["True", "False"]
        : qType === "short_answer"
          ? []
          : [...(q.options ?? [])];
    const correctOptionIndices =
      qType === "multiple_select"
        ? [...new Set(q.correctOptionIndices ?? [])].filter(
            (idx) => idx >= 0 && idx < options.length,
          )
        : [];
    const correctOptionIndex =
      qType === "multiple_select"
        ? (correctOptionIndices[0] ?? 0)
        : qType === "short_answer"
          ? 0
          : (q.correctOptionIndex ?? 0);
    const acceptedAnswers =
      qType === "short_answer"
        ? (q.acceptedAnswers ?? []).map((a) => a.trim()).filter(Boolean)
        : [];

    return {
      questionId: q.questionId ?? crypto.randomUUID(),
      type: qType,
      prompt: q.prompt,
      options,
      correctOptionIndex,
      correctOptionIndices,
      acceptedAnswers,
      explanation: q.explanation ?? "",
    };
  });
}

export function toLearnerAssessmentDto(
  record: StoredAssessmentRecord,
  attempts: StoredAssessmentAttemptRecord[],
): AssessmentDto {
  const bestScore = attempts.length > 0 ? Math.max(...attempts.map((a) => a.scorePercent)) : null;
  const passed = attempts.some((a) => a.passed);

  return {
    id: record.id,
    courseId: record.courseId,
    sectionId: record.sectionId,
    lessonId: record.lessonId,
    title: record.title,
    description: record.description,
    passingScorePercent: record.passingScorePercent,
    maxAttempts: record.maxAttempts,
    timeLimitMinutes: record.timeLimitMinutes ?? null,
    questions: record.questions.map((q) => ({
      questionId: q.questionId,
      type: normalizeQuestionType(q.type),
      prompt: q.prompt,
      options: [...q.options],
    })),
    attemptsUsed: attempts.length,
    passed,
    bestScorePercent: bestScore,
    attemptHistory: [...attempts]
      .sort((a, b) => b.attemptNumber - a.attemptNumber)
      .map((a) => ({
        attemptNumber: a.attemptNumber,
        scorePercent: a.scorePercent,
        passed: a.passed,
        durationSeconds: a.durationSeconds ?? null,
        timedOut: Boolean(a.timedOut),
        submittedAt: a.submittedAt.toISOString(),
      })),
  };
}

export function toTeacherAssessmentDto(record: StoredAssessmentRecord): TeacherAssessmentDto {
  return {
    id: record.id,
    courseId: record.courseId,
    sectionId: record.sectionId,
    lessonId: record.lessonId,
    title: record.title,
    description: record.description,
    passingScorePercent: record.passingScorePercent,
    maxAttempts: record.maxAttempts,
    timeLimitMinutes: record.timeLimitMinutes ?? null,
    questions: record.questions.map((q) => ({
      questionId: q.questionId,
      type: normalizeQuestionType(q.type),
      prompt: q.prompt,
      options: [...q.options],
      correctOptionIndex: q.correctOptionIndex,
      ...(q.correctOptionIndices && q.correctOptionIndices.length > 0
        ? { correctOptionIndices: [...q.correctOptionIndices] }
        : {}),
      ...(q.acceptedAnswers && q.acceptedAnswers.length > 0
        ? { acceptedAnswers: [...q.acceptedAnswers] }
        : {}),
      explanation: q.explanation,
    })),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toAssignmentDto(record: StoredAssignmentRecord): AssignmentDto {
  return {
    id: record.id,
    courseId: record.courseId,
    sectionId: record.sectionId,
    lessonId: record.lessonId,
    title: record.title,
    instructions: record.instructions,
    dueAt: record.dueAt ? record.dueAt.toISOString() : null,
    maxPoints: record.maxPoints,
    allowFileUpload: record.allowFileUpload,
    allowTextSubmission: record.allowTextSubmission,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toAssignmentSubmissionDto(
  record: StoredAssignmentSubmissionRecord,
  extra?: {
    studentName?: string;
    studentEmail?: string;
    assignmentTitle?: string;
    maxPoints?: number;
  },
): AssignmentSubmissionDto {
  return {
    id: record.id,
    courseId: record.courseId,
    assignmentId: record.assignmentId,
    lessonId: record.lessonId,
    userId: record.userId,
    ...(extra?.studentName ? { studentName: extra.studentName } : {}),
    ...(extra?.studentEmail ? { studentEmail: extra.studentEmail } : {}),
    ...(extra?.assignmentTitle ? { assignmentTitle: extra.assignmentTitle } : {}),
    enrollmentId: record.enrollmentId,
    textResponse: record.textResponse,
    attachmentFilename: record.attachmentFilename,
    attachmentMimeType: record.attachmentMimeType,
    hasAttachment: Boolean(record.attachmentStorageKey),
    status: record.status,
    score: record.score,
    ...(typeof extra?.maxPoints === "number" ? { maxPoints: extra.maxPoints } : {}),
    feedback: record.feedback,
    submittedAt: record.submittedAt.toISOString(),
    gradedAt: record.gradedAt ? record.gradedAt.toISOString() : null,
  };
}

export function toCertificateDto(record: StoredCertificateRecord): CertificateDto {
  return {
    id: record.id,
    certificateNumber: record.certificateNumber,
    userId: record.userId,
    courseId: record.courseId,
    ...(record.courseSlug ? { courseSlug: record.courseSlug } : {}),
    enrollmentId: record.enrollmentId,
    learnerNameSnapshot: record.learnerNameSnapshot,
    courseTitleSnapshot: record.courseTitleSnapshot,
    instructorNameSnapshot: record.instructorNameSnapshot,
    issuedAt: record.issuedAt.toISOString(),
    isValid: record.isValid,
  };
}

export function toCertificateVerificationDto(
  record: StoredCertificateRecord,
): CertificateVerificationDto {
  return {
    certificateNumber: record.certificateNumber,
    learnerNameSnapshot: record.learnerNameSnapshot,
    courseTitleSnapshot: record.courseTitleSnapshot,
    instructorNameSnapshot: record.instructorNameSnapshot,
    issuedAt: record.issuedAt.toISOString(),
    isValid: record.isValid,
    revokedAt: record.revokedAt ? record.revokedAt.toISOString() : null,
    revocationReason: record.revocationReason ?? null,
  };
}

export interface ILearningRepository {
  findEnrollment(userId: string, courseId: string): Promise<StoredEnrollmentRecord | null>;
  createEnrollment(input: {
    userId: string;
    courseId: string;
    totalLessonsSnapshot: number;
  }): Promise<StoredEnrollmentRecord>;
  revokeEnrollment(userId: string, courseId: string): Promise<void>;
  listUserEnrollments(userId: string): Promise<StoredEnrollmentRecord[]>;
  listCourseEnrollments(courseId: string): Promise<StoredEnrollmentRecord[]>;
  updateEnrollmentProgress(input: {
    enrollmentId: string;
    lastLessonId: string | null;
    completedLessonsCount: number;
    totalLessonsSnapshot: number;
    progressPercent: number;
    status: EnrollmentStatus;
    completedAt: Date | null;
    certificateId: string | null;
  }): Promise<StoredEnrollmentRecord | null>;

  listCourseProgressForUser(
    userId: string,
    courseId: string,
  ): Promise<StoredLessonProgressRecord[]>;
  listAllCourseProgressForCourse(courseId: string): Promise<StoredLessonProgressRecord[]>;
  listRecentUserProgress(userId: string, limit?: number): Promise<StoredLessonProgressRecord[]>;
  upsertLessonProgress(input: {
    userId: string;
    courseId: string;
    enrollmentId: string;
    lessonId: string;
    lastPositionSeconds?: number;
    videoDurationSeconds?: number;
    watchedSecondsDelta?: number;
    markCompleted?: boolean;
  }): Promise<StoredLessonProgressRecord>;

  findAssessmentById(id: string): Promise<StoredAssessmentRecord | null>;
  findAssessmentByLessonId(
    courseId: string,
    lessonId: string,
  ): Promise<StoredAssessmentRecord | null>;
  listCourseAssessments(courseId: string): Promise<StoredAssessmentRecord[]>;
  upsertAssessment(input: {
    courseId: string;
    sectionId: string;
    lessonId: string;
    data: UpsertAssessmentInput;
  }): Promise<StoredAssessmentRecord>;

  listUserAttempts(userId: string, assessmentId: string): Promise<StoredAssessmentAttemptRecord[]>;
  listRecentUserAttempts(userId: string, limit?: number): Promise<StoredAssessmentAttemptRecord[]>;
  listCourseAttempts(courseId: string, userId?: string): Promise<StoredAssessmentAttemptRecord[]>;
  createAttempt(input: {
    userId: string;
    courseId: string;
    assessmentId: string;
    attemptNumber: number;
    answers: StoredAttemptAnswer[];
    scorePercent: number;
    passed: boolean;
    startedAt?: Date | null;
    durationSeconds?: number | null;
    timedOut?: boolean;
    submittedAt: Date;
  }): Promise<StoredAssessmentAttemptRecord>;

  findAssignmentById(id: string): Promise<StoredAssignmentRecord | null>;
  findAssignmentByLessonId(
    courseId: string,
    lessonId: string,
  ): Promise<StoredAssignmentRecord | null>;
  listCourseAssignments(courseId: string): Promise<StoredAssignmentRecord[]>;
  upsertAssignment(input: {
    courseId: string;
    sectionId: string;
    lessonId: string;
    data: UpsertAssignmentInput;
  }): Promise<StoredAssignmentRecord>;

  findAssignmentSubmissionById(id: string): Promise<StoredAssignmentSubmissionRecord | null>;
  findUserAssignmentSubmission(
    userId: string,
    assignmentId: string,
  ): Promise<StoredAssignmentSubmissionRecord | null>;
  listUserAssignmentSubmissionsForCourses(
    userId: string,
    courseIds: string[],
  ): Promise<StoredAssignmentSubmissionRecord[]>;
  listCourseAssignmentSubmissions(courseId: string): Promise<StoredAssignmentSubmissionRecord[]>;
  upsertAssignmentSubmission(input: {
    courseId: string;
    assignmentId: string;
    lessonId: string;
    userId: string;
    enrollmentId: string;
    textResponse: string;
    attachmentStorageKey: string | null;
    attachmentFilename: string | null;
    attachmentMimeType: string | null;
    submittedAt: Date;
  }): Promise<StoredAssignmentSubmissionRecord>;
  gradeAssignmentSubmission(input: {
    submissionId: string;
    status: AssignmentSubmissionStatus;
    score: number | null;
    feedback: string;
    gradedBy: string;
    gradedAt: Date;
  }): Promise<StoredAssignmentSubmissionRecord | null>;

  findCertificateByEnrollmentId(enrollmentId: string): Promise<StoredCertificateRecord | null>;
  findCertificateByNumber(certificateNumber: string): Promise<StoredCertificateRecord | null>;
  listUserCertificates(userId: string): Promise<StoredCertificateRecord[]>;
  revokeCertificatesForCourseUser(userId: string, courseId: string): Promise<void>;
  setCertificateValidity(
    certificateId: string,
    isValid: boolean,
    reason?: string | null,
  ): Promise<StoredCertificateRecord | null>;
  listAllCertificatesAdmin(query?: {
    q?: string;
    limit?: number;
  }): Promise<StoredCertificateRecord[]>;
  createCertificate(input: {
    certificateNumber: string;
    userId: string;
    courseId: string;
    enrollmentId: string;
    learnerNameSnapshot: string;
    courseTitleSnapshot: string;
    instructorNameSnapshot: string;
    issuedAt: Date;
  }): Promise<StoredCertificateRecord>;
}

function mapMongoAssessmentDoc(doc: {
  _id: mongoose.Types.ObjectId;
  courseId: mongoose.Types.ObjectId;
  sectionId: string;
  lessonId: string;
  title: string;
  description: string;
  passingScorePercent: number;
  maxAttempts: number | null;
  timeLimitMinutes?: number | null;
  questions: StoredAssessmentQuestion[];
  createdAt: Date;
  updatedAt: Date;
}): StoredAssessmentRecord {
  return {
    id: doc._id.toString(),
    courseId: doc.courseId.toString(),
    sectionId: doc.sectionId,
    lessonId: doc.lessonId,
    title: doc.title,
    description: doc.description,
    passingScorePercent: doc.passingScorePercent,
    maxAttempts: doc.maxAttempts,
    timeLimitMinutes: doc.timeLimitMinutes ?? null,
    questions: normalizeStoredQuestions(doc.questions),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapMongoAttemptDoc(doc: {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  courseId: mongoose.Types.ObjectId;
  assessmentId: mongoose.Types.ObjectId;
  attemptNumber: number;
  answers: StoredAttemptAnswer[];
  scorePercent: number;
  passed: boolean;
  startedAt?: Date | null;
  durationSeconds?: number | null;
  timedOut?: boolean;
  submittedAt: Date;
}): StoredAssessmentAttemptRecord {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    courseId: doc.courseId.toString(),
    assessmentId: doc.assessmentId.toString(),
    attemptNumber: doc.attemptNumber,
    answers: doc.answers,
    scorePercent: doc.scorePercent,
    passed: doc.passed,
    startedAt: doc.startedAt ?? null,
    durationSeconds: doc.durationSeconds ?? null,
    timedOut: Boolean(doc.timedOut),
    submittedAt: doc.submittedAt,
  };
}

function mapMongoAssignmentDoc(doc: {
  _id: mongoose.Types.ObjectId;
  courseId: mongoose.Types.ObjectId;
  sectionId: string;
  lessonId: string;
  title: string;
  instructions: string;
  dueAt: Date | null;
  maxPoints: number;
  allowFileUpload: boolean;
  allowTextSubmission: boolean;
  createdAt: Date;
  updatedAt: Date;
}): StoredAssignmentRecord {
  return {
    id: doc._id.toString(),
    courseId: doc.courseId.toString(),
    sectionId: doc.sectionId,
    lessonId: doc.lessonId,
    title: doc.title,
    instructions: doc.instructions,
    dueAt: doc.dueAt ?? null,
    maxPoints: doc.maxPoints,
    allowFileUpload: doc.allowFileUpload,
    allowTextSubmission: doc.allowTextSubmission,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapMongoAssignmentSubmissionDoc(doc: {
  _id: mongoose.Types.ObjectId;
  courseId: mongoose.Types.ObjectId;
  assignmentId: mongoose.Types.ObjectId;
  lessonId: string;
  userId: mongoose.Types.ObjectId;
  enrollmentId: mongoose.Types.ObjectId;
  textResponse: string;
  attachmentStorageKey: string | null;
  attachmentFilename: string | null;
  attachmentMimeType: string | null;
  status: AssignmentSubmissionStatus;
  score: number | null;
  feedback: string;
  gradedBy: mongoose.Types.ObjectId | null;
  submittedAt: Date;
  gradedAt: Date | null;
}): StoredAssignmentSubmissionRecord {
  return {
    id: doc._id.toString(),
    courseId: doc.courseId.toString(),
    assignmentId: doc.assignmentId.toString(),
    lessonId: doc.lessonId,
    userId: doc.userId.toString(),
    enrollmentId: doc.enrollmentId.toString(),
    textResponse: doc.textResponse,
    attachmentStorageKey: doc.attachmentStorageKey ?? null,
    attachmentFilename: doc.attachmentFilename ?? null,
    attachmentMimeType: doc.attachmentMimeType ?? null,
    status: doc.status,
    score: doc.score ?? null,
    feedback: doc.feedback ?? "",
    gradedBy: doc.gradedBy ? doc.gradedBy.toString() : null,
    submittedAt: doc.submittedAt,
    gradedAt: doc.gradedAt ?? null,
  };
}

function isObjectIdString(value: string): boolean {
  return mongoose.Types.ObjectId.isValid(value) && /^[a-fA-F0-9]{24}$/.test(value);
}

export class MongoLearningRepository implements ILearningRepository {
  constructor(private readonly courseRepo: ICourseRepository) {}

  private async enrichEnrollment(doc: {
    _id: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    courseId: mongoose.Types.ObjectId;
    status: EnrollmentStatus;
    enrolledAt: Date;
    lastAccessedAt: Date;
    lastLessonId: string | null;
    progressPercent: number;
    completedLessonsCount: number;
    totalLessonsSnapshot: number;
    completedAt: Date | null;
    certificateId: mongoose.Types.ObjectId | null;
  }): Promise<StoredEnrollmentRecord> {
    const [course, cert] = await Promise.all([
      this.courseRepo.findCourseById(doc.courseId.toString()),
      doc.certificateId
        ? CertificateModel.findById(doc.certificateId).lean()
        : Promise.resolve(null),
    ]);

    return {
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      courseId: doc.courseId.toString(),
      ...(course
        ? {
            courseTitle: course.title,
            courseSlug: course.slug,
            ...(course.categoryName ? { categoryName: course.categoryName } : {}),
            ...(course.instructor?.displayName
              ? { instructorName: course.instructor.displayName }
              : {}),
            thumbnailUrl:
              course.status === "published" && course.thumbnailStorageKey
                ? COURSE_ENDPOINTS.thumbnail(course.thumbnailStorageKey)
                : null,
          }
        : {}),
      status: doc.status,
      enrolledAt: doc.enrolledAt,
      lastAccessedAt: doc.lastAccessedAt,
      lastLessonId: doc.lastLessonId,
      progressPercent: doc.progressPercent,
      completedLessonsCount: doc.completedLessonsCount,
      totalLessonsSnapshot: doc.totalLessonsSnapshot,
      completedAt: doc.completedAt,
      certificateId: doc.certificateId ? doc.certificateId.toString() : null,
      certificateNumber: cert ? cert.certificateNumber : null,
    };
  }

  public async findEnrollment(
    userId: string,
    courseId: string,
  ): Promise<StoredEnrollmentRecord | null> {
    if (!isObjectIdString(userId) || !isObjectIdString(courseId)) return null;
    const doc = await EnrollmentModel.findOne({ userId, courseId }).lean();
    return doc ? this.enrichEnrollment(doc) : null;
  }

  public async createEnrollment(input: {
    userId: string;
    courseId: string;
    totalLessonsSnapshot: number;
  }): Promise<StoredEnrollmentRecord> {
    const now = new Date();
    const existing = await EnrollmentModel.findOne({
      userId: input.userId,
      courseId: input.courseId,
    }).lean();
    if (existing) {
      if (existing.status === "revoked") {
        const reactivated = await EnrollmentModel.findByIdAndUpdate(
          existing._id,
          {
            $set: {
              status: "active",
              enrolledAt: now,
              lastAccessedAt: now,
              totalLessonsSnapshot: input.totalLessonsSnapshot,
            },
          },
          { new: true },
        ).lean();
        await CourseModel.updateOne({ _id: input.courseId }, { $inc: { enrollmentCount: 1 } });
        return this.enrichEnrollment(reactivated!);
      }
      return this.enrichEnrollment(existing);
    }

    const created = await EnrollmentModel.create({
      userId: input.userId,
      courseId: input.courseId,
      status: "active",
      enrolledAt: now,
      lastAccessedAt: now,
      totalLessonsSnapshot: input.totalLessonsSnapshot,
    });
    await CourseModel.updateOne({ _id: input.courseId }, { $inc: { enrollmentCount: 1 } });
    return this.enrichEnrollment(created.toObject());
  }

  public async revokeEnrollment(userId: string, courseId: string): Promise<void> {
    if (!isObjectIdString(userId) || !isObjectIdString(courseId)) return;
    const res = await EnrollmentModel.findOneAndUpdate(
      { userId, courseId, status: { $ne: "revoked" } },
      { $set: { status: "revoked" } },
    ).lean();
    if (res) {
      await CourseModel.updateOne(
        { _id: courseId, enrollmentCount: { $gt: 0 } },
        { $inc: { enrollmentCount: -1 } },
      );
    }
  }

  public async listUserEnrollments(userId: string): Promise<StoredEnrollmentRecord[]> {
    if (!isObjectIdString(userId)) return [];
    const docs = await EnrollmentModel.find({ userId }).sort({ lastAccessedAt: -1 }).lean();
    return Promise.all(docs.map((doc) => this.enrichEnrollment(doc)));
  }

  public async listCourseEnrollments(courseId: string): Promise<StoredEnrollmentRecord[]> {
    if (!isObjectIdString(courseId)) return [];
    const docs = await EnrollmentModel.find({ courseId }).lean();
    return Promise.all(docs.map((doc) => this.enrichEnrollment(doc)));
  }

  public async updateEnrollmentProgress(input: {
    enrollmentId: string;
    lastLessonId: string | null;
    completedLessonsCount: number;
    totalLessonsSnapshot: number;
    progressPercent: number;
    status: EnrollmentStatus;
    completedAt: Date | null;
    certificateId: string | null;
  }): Promise<StoredEnrollmentRecord | null> {
    if (!isObjectIdString(input.enrollmentId)) return null;
    const updated = await EnrollmentModel.findByIdAndUpdate(
      input.enrollmentId,
      {
        $set: {
          lastAccessedAt: new Date(),
          lastLessonId: input.lastLessonId,
          completedLessonsCount: input.completedLessonsCount,
          totalLessonsSnapshot: input.totalLessonsSnapshot,
          progressPercent: input.progressPercent,
          status: input.status,
          completedAt: input.completedAt,
          certificateId: input.certificateId,
        },
      },
      { new: true },
    ).lean();
    return updated ? this.enrichEnrollment(updated) : null;
  }

  public async listCourseProgressForUser(
    userId: string,
    courseId: string,
  ): Promise<StoredLessonProgressRecord[]> {
    if (!isObjectIdString(userId) || !isObjectIdString(courseId)) return [];
    const docs = await LearningProgressModel.find({ userId, courseId }).lean();
    return docs.map((doc) => mapMongoProgressDoc(doc));
  }

  public async listAllCourseProgressForCourse(
    courseId: string,
  ): Promise<StoredLessonProgressRecord[]> {
    if (!isObjectIdString(courseId)) return [];
    const docs = await LearningProgressModel.find({ courseId }).lean();
    return docs.map((doc) => mapMongoProgressDoc(doc));
  }

  public async upsertLessonProgress(input: {
    userId: string;
    courseId: string;
    enrollmentId: string;
    lessonId: string;
    lastPositionSeconds?: number;
    videoDurationSeconds?: number;
    watchedSecondsDelta?: number;
    markCompleted?: boolean;
  }): Promise<StoredLessonProgressRecord> {
    const existing = await LearningProgressModel.findOne({
      userId: input.userId,
      courseId: input.courseId,
      lessonId: input.lessonId,
    }).lean();

    const now = new Date();
    const isCompleted = existing?.isCompleted || Boolean(input.markCompleted);
    const completedAt = isCompleted ? (existing?.completedAt ?? now) : null;
    const lastPositionSeconds =
      input.lastPositionSeconds !== undefined
        ? input.lastPositionSeconds
        : (existing?.lastPositionSeconds ?? 0);
    const videoDurationSeconds =
      input.videoDurationSeconds !== undefined
        ? input.videoDurationSeconds
        : (existing?.videoDurationSeconds ?? null);
    const watchPercent = computeWatchPercent(
      isCompleted,
      lastPositionSeconds,
      videoDurationSeconds,
    );
    const totalWatchedSeconds =
      (existing?.totalWatchedSeconds ?? 0) + (input.watchedSecondsDelta ?? 0);

    try {
      const updated = await LearningProgressModel.findOneAndUpdate(
        { userId: input.userId, courseId: input.courseId, lessonId: input.lessonId },
        {
          $setOnInsert: { startedAt: now },
          $set: {
            enrollmentId: input.enrollmentId,
            isCompleted,
            lastPositionSeconds,
            videoDurationSeconds,
            watchPercent,
            totalWatchedSeconds,
            completedAt,
          },
        },
        { upsert: true, new: true },
      ).lean();

      return mapMongoProgressDoc(updated!);
    } catch (err) {
      // Retry safely once on concurrent first-insert unique index race (E11000)
      if ((err as { code?: number })?.code === 11000) {
        const retried = await LearningProgressModel.findOneAndUpdate(
          { userId: input.userId, courseId: input.courseId, lessonId: input.lessonId },
          {
            $set: {
              enrollmentId: input.enrollmentId,
              isCompleted,
              lastPositionSeconds,
              videoDurationSeconds,
              watchPercent,
              completedAt,
            },
            $inc: { totalWatchedSeconds: input.watchedSecondsDelta ?? 0 },
          },
          { new: true },
        ).lean();
        if (retried) return mapMongoProgressDoc(retried);
      }
      throw err;
    }
  }

  public async findAssessmentById(id: string): Promise<StoredAssessmentRecord | null> {
    if (!isObjectIdString(id)) return null;
    const doc = await AssessmentModel.findById(id).lean();
    return doc ? mapMongoAssessmentDoc(doc) : null;
  }

  public async findAssessmentByLessonId(
    courseId: string,
    lessonId: string,
  ): Promise<StoredAssessmentRecord | null> {
    if (!isObjectIdString(courseId)) return null;
    const doc = await AssessmentModel.findOne({ courseId, lessonId }).lean();
    return doc ? mapMongoAssessmentDoc(doc) : null;
  }

  public async listCourseAssessments(courseId: string): Promise<StoredAssessmentRecord[]> {
    if (!isObjectIdString(courseId)) return [];
    const docs = await AssessmentModel.find({ courseId }).lean();
    return docs.map((doc) => mapMongoAssessmentDoc(doc));
  }

  public async upsertAssessment(input: {
    courseId: string;
    sectionId: string;
    lessonId: string;
    data: UpsertAssessmentInput;
  }): Promise<StoredAssessmentRecord> {
    const questions = normalizeStoredQuestions(input.data.questions);

    const updated = await AssessmentModel.findOneAndUpdate(
      { courseId: input.courseId, lessonId: input.lessonId },
      {
        $set: {
          sectionId: input.sectionId,
          title: input.data.title,
          description: input.data.description ?? "",
          passingScorePercent: input.data.passingScorePercent,
          maxAttempts: input.data.maxAttempts ?? null,
          timeLimitMinutes: input.data.timeLimitMinutes ?? null,
          questions,
        },
      },
      { upsert: true, new: true },
    ).lean();

    return mapMongoAssessmentDoc(updated!);
  }

  public async listUserAttempts(
    userId: string,
    assessmentId: string,
  ): Promise<StoredAssessmentAttemptRecord[]> {
    if (!isObjectIdString(userId) || !isObjectIdString(assessmentId)) return [];
    const docs = await AssessmentAttemptModel.find({ userId, assessmentId })
      .sort({ attemptNumber: 1 })
      .lean();
    return docs.map((doc) => mapMongoAttemptDoc(doc));
  }

  public async listRecentUserProgress(
    userId: string,
    limit = 10,
  ): Promise<StoredLessonProgressRecord[]> {
    if (!isObjectIdString(userId)) return [];
    const docs = await LearningProgressModel.find({ userId })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .lean();
    return docs.map((doc) => mapMongoProgressDoc(doc));
  }

  public async listRecentUserAttempts(
    userId: string,
    limit = 10,
  ): Promise<StoredAssessmentAttemptRecord[]> {
    if (!isObjectIdString(userId)) return [];
    const docs = await AssessmentAttemptModel.find({ userId })
      .sort({ submittedAt: -1 })
      .limit(limit)
      .lean();
    return docs.map((doc) => mapMongoAttemptDoc(doc));
  }

  public async listCourseAttempts(
    courseId: string,
    userId?: string,
  ): Promise<StoredAssessmentAttemptRecord[]> {
    if (!isObjectIdString(courseId)) return [];
    const filter: Record<string, unknown> = { courseId };
    if (userId) {
      if (!isObjectIdString(userId)) return [];
      filter.userId = userId;
    }
    const docs = await AssessmentAttemptModel.find(filter).lean();
    return docs.map((doc) => mapMongoAttemptDoc(doc));
  }

  public async createAttempt(input: {
    userId: string;
    courseId: string;
    assessmentId: string;
    attemptNumber: number;
    answers: StoredAttemptAnswer[];
    scorePercent: number;
    passed: boolean;
    startedAt?: Date | null;
    durationSeconds?: number | null;
    timedOut?: boolean;
    submittedAt: Date;
  }): Promise<StoredAssessmentAttemptRecord> {
    const created = await AssessmentAttemptModel.create({
      userId: input.userId,
      courseId: input.courseId,
      assessmentId: input.assessmentId,
      attemptNumber: input.attemptNumber,
      answers: input.answers,
      scorePercent: input.scorePercent,
      passed: input.passed,
      startedAt: input.startedAt ?? null,
      durationSeconds: input.durationSeconds ?? null,
      timedOut: Boolean(input.timedOut),
      submittedAt: input.submittedAt,
    });
    return mapMongoAttemptDoc(created);
  }

  public async findAssignmentById(id: string): Promise<StoredAssignmentRecord | null> {
    if (!isObjectIdString(id)) return null;
    const doc = await AssignmentModel.findById(id).lean();
    return doc ? mapMongoAssignmentDoc(doc) : null;
  }

  public async findAssignmentByLessonId(
    courseId: string,
    lessonId: string,
  ): Promise<StoredAssignmentRecord | null> {
    if (!isObjectIdString(courseId)) return null;
    const doc = await AssignmentModel.findOne({ courseId, lessonId }).lean();
    return doc ? mapMongoAssignmentDoc(doc) : null;
  }

  public async listCourseAssignments(courseId: string): Promise<StoredAssignmentRecord[]> {
    if (!isObjectIdString(courseId)) return [];
    const docs = await AssignmentModel.find({ courseId }).lean();
    return docs.map((doc) => mapMongoAssignmentDoc(doc));
  }

  public async upsertAssignment(input: {
    courseId: string;
    sectionId: string;
    lessonId: string;
    data: UpsertAssignmentInput;
  }): Promise<StoredAssignmentRecord> {
    const updated = await AssignmentModel.findOneAndUpdate(
      { courseId: input.courseId, lessonId: input.lessonId },
      {
        $set: {
          sectionId: input.sectionId,
          title: input.data.title,
          instructions: input.data.instructions,
          dueAt: input.data.dueAt ? new Date(input.data.dueAt) : null,
          maxPoints: input.data.maxPoints,
          allowFileUpload: input.data.allowFileUpload,
          allowTextSubmission: input.data.allowTextSubmission,
        },
      },
      { upsert: true, new: true },
    ).lean();
    return mapMongoAssignmentDoc(updated!);
  }

  public async findAssignmentSubmissionById(
    id: string,
  ): Promise<StoredAssignmentSubmissionRecord | null> {
    if (!isObjectIdString(id)) return null;
    const doc = await AssignmentSubmissionModel.findById(id).lean();
    return doc ? mapMongoAssignmentSubmissionDoc(doc) : null;
  }

  public async findUserAssignmentSubmission(
    userId: string,
    assignmentId: string,
  ): Promise<StoredAssignmentSubmissionRecord | null> {
    if (!isObjectIdString(userId) || !isObjectIdString(assignmentId)) return null;
    const doc = await AssignmentSubmissionModel.findOne({ userId, assignmentId }).lean();
    return doc ? mapMongoAssignmentSubmissionDoc(doc) : null;
  }

  public async listUserAssignmentSubmissionsForCourses(
    userId: string,
    courseIds: string[],
  ): Promise<StoredAssignmentSubmissionRecord[]> {
    const validCourses = courseIds.filter((c) => isObjectIdString(c));
    if (!isObjectIdString(userId) || validCourses.length === 0) return [];
    const docs = await AssignmentSubmissionModel.find({
      userId,
      courseId: { $in: validCourses },
    }).lean();
    return docs.map((doc) => mapMongoAssignmentSubmissionDoc(doc));
  }

  public async listCourseAssignmentSubmissions(
    courseId: string,
  ): Promise<StoredAssignmentSubmissionRecord[]> {
    if (!isObjectIdString(courseId)) return [];
    const docs = await AssignmentSubmissionModel.find({ courseId })
      .sort({ submittedAt: -1 })
      .lean();
    return docs.map((doc) => mapMongoAssignmentSubmissionDoc(doc));
  }

  public async upsertAssignmentSubmission(input: {
    courseId: string;
    assignmentId: string;
    lessonId: string;
    userId: string;
    enrollmentId: string;
    textResponse: string;
    attachmentStorageKey: string | null;
    attachmentFilename: string | null;
    attachmentMimeType: string | null;
    submittedAt: Date;
  }): Promise<StoredAssignmentSubmissionRecord> {
    const updated = await AssignmentSubmissionModel.findOneAndUpdate(
      { userId: input.userId, assignmentId: input.assignmentId },
      {
        $set: {
          courseId: input.courseId,
          lessonId: input.lessonId,
          enrollmentId: input.enrollmentId,
          textResponse: input.textResponse,
          attachmentStorageKey: input.attachmentStorageKey,
          attachmentFilename: input.attachmentFilename,
          attachmentMimeType: input.attachmentMimeType,
          status: "submitted",
          score: null,
          feedback: "",
          gradedBy: null,
          gradedAt: null,
          submittedAt: input.submittedAt,
        },
      },
      { upsert: true, new: true },
    ).lean();
    return mapMongoAssignmentSubmissionDoc(updated!);
  }

  public async gradeAssignmentSubmission(input: {
    submissionId: string;
    status: AssignmentSubmissionStatus;
    score: number | null;
    feedback: string;
    gradedBy: string;
    gradedAt: Date;
  }): Promise<StoredAssignmentSubmissionRecord | null> {
    if (!isObjectIdString(input.submissionId)) return null;
    const updated = await AssignmentSubmissionModel.findByIdAndUpdate(
      input.submissionId,
      {
        $set: {
          status: input.status,
          score: input.score,
          feedback: input.feedback,
          gradedBy: input.gradedBy,
          gradedAt: input.gradedAt,
        },
      },
      { new: true },
    ).lean();
    return updated ? mapMongoAssignmentSubmissionDoc(updated) : null;
  }

  public async findCertificateByEnrollmentId(
    enrollmentId: string,
  ): Promise<StoredCertificateRecord | null> {
    if (!isObjectIdString(enrollmentId)) return null;
    const doc = await CertificateModel.findOne({ enrollmentId }).lean();
    if (!doc) return null;
    const course = await this.courseRepo.findCourseById(doc.courseId.toString());
    return {
      id: doc._id.toString(),
      certificateNumber: doc.certificateNumber,
      userId: doc.userId.toString(),
      courseId: doc.courseId.toString(),
      ...(course ? { courseSlug: course.slug } : {}),
      enrollmentId: doc.enrollmentId.toString(),
      learnerNameSnapshot: doc.learnerNameSnapshot,
      courseTitleSnapshot: doc.courseTitleSnapshot,
      instructorNameSnapshot: doc.instructorNameSnapshot,
      issuedAt: doc.issuedAt,
      isValid: doc.isValid,
    };
  }

  public async findCertificateByNumber(
    certificateNumber: string,
  ): Promise<StoredCertificateRecord | null> {
    const doc = await CertificateModel.findOne({
      certificateNumber: certificateNumber.trim().toUpperCase(),
    }).lean();
    if (!doc) return null;
    const course = await this.courseRepo.findCourseById(doc.courseId.toString());
    return {
      id: doc._id.toString(),
      certificateNumber: doc.certificateNumber,
      userId: doc.userId.toString(),
      courseId: doc.courseId.toString(),
      ...(course ? { courseSlug: course.slug } : {}),
      enrollmentId: doc.enrollmentId.toString(),
      learnerNameSnapshot: doc.learnerNameSnapshot,
      courseTitleSnapshot: doc.courseTitleSnapshot,
      instructorNameSnapshot: doc.instructorNameSnapshot,
      issuedAt: doc.issuedAt,
      isValid: doc.isValid,
      revokedAt: doc.revokedAt ?? null,
      revocationReason: doc.revocationReason ?? null,
    };
  }

  public async listUserCertificates(userId: string): Promise<StoredCertificateRecord[]> {
    if (!isObjectIdString(userId)) return [];
    const docs = await CertificateModel.find({ userId }).sort({ issuedAt: -1 }).lean();
    const results: StoredCertificateRecord[] = [];
    for (const doc of docs) {
      const course = await this.courseRepo.findCourseById(doc.courseId.toString());
      results.push({
        id: doc._id.toString(),
        certificateNumber: doc.certificateNumber,
        userId: doc.userId.toString(),
        courseId: doc.courseId.toString(),
        ...(course ? { courseSlug: course.slug } : {}),
        enrollmentId: doc.enrollmentId.toString(),
        learnerNameSnapshot: doc.learnerNameSnapshot,
        courseTitleSnapshot: doc.courseTitleSnapshot,
        instructorNameSnapshot: doc.instructorNameSnapshot,
        issuedAt: doc.issuedAt,
        isValid: doc.isValid,
        revokedAt: doc.revokedAt ?? null,
        revocationReason: doc.revocationReason ?? null,
      });
    }
    return results;
  }

  public async createCertificate(input: {
    certificateNumber: string;
    userId: string;
    courseId: string;
    enrollmentId: string;
    learnerNameSnapshot: string;
    courseTitleSnapshot: string;
    instructorNameSnapshot: string;
    issuedAt: Date;
  }): Promise<StoredCertificateRecord> {
    const created = await CertificateModel.create({
      ...input,
      isValid: true,
    });
    const course = await this.courseRepo.findCourseById(input.courseId);
    return {
      id: created._id.toString(),
      certificateNumber: created.certificateNumber,
      userId: created.userId.toString(),
      courseId: created.courseId.toString(),
      ...(course ? { courseSlug: course.slug } : {}),
      enrollmentId: created.enrollmentId.toString(),
      learnerNameSnapshot: created.learnerNameSnapshot,
      courseTitleSnapshot: created.courseTitleSnapshot,
      instructorNameSnapshot: created.instructorNameSnapshot,
      issuedAt: created.issuedAt,
      isValid: created.isValid,
    };
  }

  public async revokeCertificatesForCourseUser(userId: string, courseId: string): Promise<void> {
    if (!isObjectIdString(userId) || !isObjectIdString(courseId)) return;
    await CertificateModel.updateMany(
      { userId, courseId, isValid: true },
      { $set: { isValid: false } },
    );
  }

  public async setCertificateValidity(
    certificateId: string,
    isValid: boolean,
    reason?: string | null,
  ): Promise<StoredCertificateRecord | null> {
    if (!isObjectIdString(certificateId)) return null;
    const updated = await CertificateModel.findByIdAndUpdate(
      certificateId,
      {
        $set: {
          isValid,
          revokedAt: isValid ? null : new Date(),
          revocationReason: isValid ? null : (reason ?? null),
        },
      },
      { new: true },
    ).lean();
    if (!updated) return null;
    const course = await this.courseRepo.findCourseById(updated.courseId.toString());
    return {
      id: updated._id.toString(),
      certificateNumber: updated.certificateNumber,
      userId: updated.userId.toString(),
      courseId: updated.courseId.toString(),
      ...(course ? { courseSlug: course.slug } : {}),
      enrollmentId: updated.enrollmentId.toString(),
      learnerNameSnapshot: updated.learnerNameSnapshot,
      courseTitleSnapshot: updated.courseTitleSnapshot,
      instructorNameSnapshot: updated.instructorNameSnapshot,
      issuedAt: updated.issuedAt,
      isValid: updated.isValid,
      revokedAt: updated.revokedAt ?? null,
      revocationReason: updated.revocationReason ?? null,
    };
  }

  public async listAllCertificatesAdmin(
    query: { q?: string; limit?: number } = {},
  ): Promise<StoredCertificateRecord[]> {
    const q = query.q?.trim();
    const filter = q
      ? {
          $or: [
            { certificateNumber: { $regex: q, $options: "i" } },
            { learnerNameSnapshot: { $regex: q, $options: "i" } },
            { courseTitleSnapshot: { $regex: q, $options: "i" } },
          ],
        }
      : {};
    const docs = await CertificateModel.find(filter)
      .sort({ issuedAt: -1 })
      .limit(query.limit ?? 100)
      .lean();
    return docs.map((doc) => ({
      id: doc._id.toString(),
      certificateNumber: doc.certificateNumber,
      userId: doc.userId.toString(),
      courseId: doc.courseId.toString(),
      enrollmentId: doc.enrollmentId.toString(),
      learnerNameSnapshot: doc.learnerNameSnapshot,
      courseTitleSnapshot: doc.courseTitleSnapshot,
      instructorNameSnapshot: doc.instructorNameSnapshot,
      issuedAt: doc.issuedAt,
      isValid: doc.isValid,
      revokedAt: doc.revokedAt ?? null,
      revocationReason: doc.revocationReason ?? null,
    }));
  }
}

export class InMemoryLearningRepository implements ILearningRepository {
  public readonly enrollments = new Map<string, StoredEnrollmentRecord>();
  public readonly progress = new Map<string, StoredLessonProgressRecord>();
  public readonly assessments = new Map<string, StoredAssessmentRecord>();
  public readonly attempts = new Map<string, StoredAssessmentAttemptRecord>();
  public readonly assignments = new Map<string, StoredAssignmentRecord>();
  public readonly assignmentSubmissions = new Map<string, StoredAssignmentSubmissionRecord>();
  public readonly certificates = new Map<string, StoredCertificateRecord>();

  constructor(private readonly courseRepo: ICourseRepository) {}

  private async enrichEnrollment(record: StoredEnrollmentRecord): Promise<StoredEnrollmentRecord> {
    const course = await this.courseRepo.findCourseById(record.courseId);
    const cert = record.certificateId ? this.certificates.get(record.certificateId) : undefined;
    return {
      ...record,
      ...(course
        ? {
            courseTitle: course.title,
            courseSlug: course.slug,
            ...(course.categoryName ? { categoryName: course.categoryName } : {}),
            ...(course.instructor?.displayName
              ? { instructorName: course.instructor.displayName }
              : {}),
            thumbnailUrl:
              course.status === "published" && course.thumbnailStorageKey
                ? COURSE_ENDPOINTS.thumbnail(course.thumbnailStorageKey)
                : null,
          }
        : {}),
      certificateNumber: cert ? cert.certificateNumber : null,
    };
  }

  public async findEnrollment(
    userId: string,
    courseId: string,
  ): Promise<StoredEnrollmentRecord | null> {
    for (const enr of this.enrollments.values()) {
      if (enr.userId === userId && enr.courseId === courseId) {
        return this.enrichEnrollment(enr);
      }
    }
    return null;
  }

  public async createEnrollment(input: {
    userId: string;
    courseId: string;
    totalLessonsSnapshot: number;
  }): Promise<StoredEnrollmentRecord> {
    const now = new Date();
    for (const existing of this.enrollments.values()) {
      if (existing.userId === input.userId && existing.courseId === input.courseId) {
        if (existing.status === "revoked") {
          existing.status = "active";
          existing.enrolledAt = now;
          existing.lastAccessedAt = now;
          existing.totalLessonsSnapshot = input.totalLessonsSnapshot;
          if (this.courseRepo instanceof InMemoryCourseRepository) {
            const c = this.courseRepo.courses.get(input.courseId);
            if (c) c.enrollmentCount += 1;
          }
        }
        return this.enrichEnrollment(existing);
      }
    }

    const record: StoredEnrollmentRecord = {
      id: new mongoose.Types.ObjectId().toString(),
      userId: input.userId,
      courseId: input.courseId,
      status: "active",
      enrolledAt: now,
      lastAccessedAt: now,
      lastLessonId: null,
      progressPercent: 0,
      completedLessonsCount: 0,
      totalLessonsSnapshot: input.totalLessonsSnapshot,
      completedAt: null,
      certificateId: null,
    };
    this.enrollments.set(record.id, record);

    if (this.courseRepo instanceof InMemoryCourseRepository) {
      const c = this.courseRepo.courses.get(input.courseId);
      if (c) c.enrollmentCount += 1;
    }

    return this.enrichEnrollment(record);
  }

  public async revokeEnrollment(userId: string, courseId: string): Promise<void> {
    for (const enr of this.enrollments.values()) {
      if (enr.userId === userId && enr.courseId === courseId && enr.status !== "revoked") {
        enr.status = "revoked";
        if (this.courseRepo instanceof InMemoryCourseRepository) {
          const c = this.courseRepo.courses.get(courseId);
          if (c && c.enrollmentCount > 0) c.enrollmentCount -= 1;
        }
      }
    }
  }

  public async listUserEnrollments(userId: string): Promise<StoredEnrollmentRecord[]> {
    const matching = [...this.enrollments.values()]
      .filter((e) => e.userId === userId)
      .sort((a, b) => b.lastAccessedAt.getTime() - a.lastAccessedAt.getTime());
    return Promise.all(matching.map((e) => this.enrichEnrollment(e)));
  }

  public async listCourseEnrollments(courseId: string): Promise<StoredEnrollmentRecord[]> {
    const matching = [...this.enrollments.values()].filter((e) => e.courseId === courseId);
    return Promise.all(matching.map((e) => this.enrichEnrollment(e)));
  }

  public async updateEnrollmentProgress(input: {
    enrollmentId: string;
    lastLessonId: string | null;
    completedLessonsCount: number;
    totalLessonsSnapshot: number;
    progressPercent: number;
    status: EnrollmentStatus;
    completedAt: Date | null;
    certificateId: string | null;
  }): Promise<StoredEnrollmentRecord | null> {
    const existing = this.enrollments.get(input.enrollmentId);
    if (!existing) return null;
    existing.lastAccessedAt = new Date();
    existing.lastLessonId = input.lastLessonId;
    existing.completedLessonsCount = input.completedLessonsCount;
    existing.totalLessonsSnapshot = input.totalLessonsSnapshot;
    existing.progressPercent = input.progressPercent;
    existing.status = input.status;
    existing.completedAt = input.completedAt;
    existing.certificateId = input.certificateId;
    return this.enrichEnrollment(existing);
  }

  private progressKey(userId: string, courseId: string, lessonId: string) {
    return `${userId}::${courseId}::${lessonId}`;
  }

  public async listCourseProgressForUser(
    userId: string,
    courseId: string,
  ): Promise<StoredLessonProgressRecord[]> {
    return [...this.progress.values()]
      .filter((p) => p.userId === userId && p.courseId === courseId)
      .map((p) => ({ ...p }));
  }

  public async listAllCourseProgressForCourse(
    courseId: string,
  ): Promise<StoredLessonProgressRecord[]> {
    return [...this.progress.values()]
      .filter((p) => p.courseId === courseId)
      .map((p) => ({ ...p }));
  }

  public async listRecentUserProgress(
    userId: string,
    limit = 10,
  ): Promise<StoredLessonProgressRecord[]> {
    return [...this.progress.values()]
      .filter((p) => p.userId === userId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, limit)
      .map((p) => ({ ...p }));
  }

  public async upsertLessonProgress(input: {
    userId: string;
    courseId: string;
    enrollmentId: string;
    lessonId: string;
    lastPositionSeconds?: number;
    videoDurationSeconds?: number;
    watchedSecondsDelta?: number;
    markCompleted?: boolean;
  }): Promise<StoredLessonProgressRecord> {
    const key = this.progressKey(input.userId, input.courseId, input.lessonId);
    const existing = this.progress.get(key);
    const now = new Date();
    const isCompleted = Boolean(existing?.isCompleted) || Boolean(input.markCompleted);
    const lastPositionSeconds =
      input.lastPositionSeconds !== undefined
        ? input.lastPositionSeconds
        : (existing?.lastPositionSeconds ?? 0);
    const videoDurationSeconds =
      input.videoDurationSeconds !== undefined
        ? input.videoDurationSeconds
        : (existing?.videoDurationSeconds ?? null);

    const record: StoredLessonProgressRecord = {
      id: existing?.id ?? new mongoose.Types.ObjectId().toString(),
      userId: input.userId,
      courseId: input.courseId,
      enrollmentId: input.enrollmentId,
      lessonId: input.lessonId,
      isCompleted,
      lastPositionSeconds,
      videoDurationSeconds,
      watchPercent: computeWatchPercent(isCompleted, lastPositionSeconds, videoDurationSeconds),
      totalWatchedSeconds: (existing?.totalWatchedSeconds ?? 0) + (input.watchedSecondsDelta ?? 0),
      startedAt: existing?.startedAt ?? now,
      completedAt: isCompleted ? (existing?.completedAt ?? now) : null,
      updatedAt: now,
    };
    this.progress.set(key, record);
    return { ...record };
  }

  public async findAssessmentById(id: string): Promise<StoredAssessmentRecord | null> {
    const found = this.assessments.get(id);
    if (!found) return null;
    return {
      ...found,
      questions: found.questions.map((q) => ({ ...q, options: [...q.options] })),
    };
  }

  public async findAssessmentByLessonId(
    courseId: string,
    lessonId: string,
  ): Promise<StoredAssessmentRecord | null> {
    for (const a of this.assessments.values()) {
      if (a.courseId === courseId && a.lessonId === lessonId) {
        return { ...a, questions: a.questions.map((q) => ({ ...q, options: [...q.options] })) };
      }
    }
    return null;
  }

  public async listCourseAssessments(courseId: string): Promise<StoredAssessmentRecord[]> {
    return [...this.assessments.values()]
      .filter((a) => a.courseId === courseId)
      .map((a) => ({
        ...a,
        questions: a.questions.map((q) => ({ ...q, options: [...q.options] })),
      }));
  }

  public async upsertAssessment(input: {
    courseId: string;
    sectionId: string;
    lessonId: string;
    data: UpsertAssessmentInput;
  }): Promise<StoredAssessmentRecord> {
    const existing = await this.findAssessmentByLessonId(input.courseId, input.lessonId);
    const now = new Date();
    const questions = normalizeStoredQuestions(input.data.questions);

    const record: StoredAssessmentRecord = {
      id: existing?.id ?? new mongoose.Types.ObjectId().toString(),
      courseId: input.courseId,
      sectionId: input.sectionId,
      lessonId: input.lessonId,
      title: input.data.title,
      description: input.data.description ?? "",
      passingScorePercent: input.data.passingScorePercent,
      maxAttempts: input.data.maxAttempts ?? null,
      timeLimitMinutes: input.data.timeLimitMinutes ?? null,
      questions,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.assessments.set(record.id, record);
    return {
      ...record,
      questions: record.questions.map((q) => ({ ...q, options: [...q.options] })),
    };
  }

  public async listUserAttempts(
    userId: string,
    assessmentId: string,
  ): Promise<StoredAssessmentAttemptRecord[]> {
    return [...this.attempts.values()]
      .filter((a) => a.userId === userId && a.assessmentId === assessmentId)
      .sort((a, b) => a.attemptNumber - b.attemptNumber)
      .map((a) => ({ ...a }));
  }

  public async listRecentUserAttempts(
    userId: string,
    limit = 10,
  ): Promise<StoredAssessmentAttemptRecord[]> {
    return [...this.attempts.values()]
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime())
      .slice(0, limit)
      .map((a) => ({ ...a }));
  }

  public async listCourseAttempts(
    courseId: string,
    userId?: string,
  ): Promise<StoredAssessmentAttemptRecord[]> {
    return [...this.attempts.values()]
      .filter((a) => a.courseId === courseId && (!userId || a.userId === userId))
      .map((a) => ({ ...a }));
  }

  public async createAttempt(input: {
    userId: string;
    courseId: string;
    assessmentId: string;
    attemptNumber: number;
    answers: StoredAttemptAnswer[];
    scorePercent: number;
    passed: boolean;
    startedAt?: Date | null;
    durationSeconds?: number | null;
    timedOut?: boolean;
    submittedAt: Date;
  }): Promise<StoredAssessmentAttemptRecord> {
    const record: StoredAssessmentAttemptRecord = {
      id: new mongoose.Types.ObjectId().toString(),
      userId: input.userId,
      courseId: input.courseId,
      assessmentId: input.assessmentId,
      attemptNumber: input.attemptNumber,
      answers: input.answers.map((a) => ({ ...a })),
      scorePercent: input.scorePercent,
      passed: input.passed,
      startedAt: input.startedAt ?? null,
      durationSeconds: input.durationSeconds ?? null,
      timedOut: Boolean(input.timedOut),
      submittedAt: input.submittedAt,
    };
    this.attempts.set(record.id, record);
    return { ...record };
  }

  public async findAssignmentById(id: string): Promise<StoredAssignmentRecord | null> {
    const found = this.assignments.get(id);
    return found ? { ...found } : null;
  }

  public async findAssignmentByLessonId(
    courseId: string,
    lessonId: string,
  ): Promise<StoredAssignmentRecord | null> {
    for (const a of this.assignments.values()) {
      if (a.courseId === courseId && a.lessonId === lessonId) {
        return { ...a };
      }
    }
    return null;
  }

  public async listCourseAssignments(courseId: string): Promise<StoredAssignmentRecord[]> {
    return [...this.assignments.values()]
      .filter((a) => a.courseId === courseId)
      .map((a) => ({ ...a }));
  }

  public async upsertAssignment(input: {
    courseId: string;
    sectionId: string;
    lessonId: string;
    data: UpsertAssignmentInput;
  }): Promise<StoredAssignmentRecord> {
    const existing = await this.findAssignmentByLessonId(input.courseId, input.lessonId);
    const now = new Date();
    const record: StoredAssignmentRecord = {
      id: existing?.id ?? new mongoose.Types.ObjectId().toString(),
      courseId: input.courseId,
      sectionId: input.sectionId,
      lessonId: input.lessonId,
      title: input.data.title,
      instructions: input.data.instructions,
      dueAt: input.data.dueAt ? new Date(input.data.dueAt) : null,
      maxPoints: input.data.maxPoints,
      allowFileUpload: input.data.allowFileUpload,
      allowTextSubmission: input.data.allowTextSubmission,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.assignments.set(record.id, record);
    return { ...record };
  }

  public async findAssignmentSubmissionById(
    id: string,
  ): Promise<StoredAssignmentSubmissionRecord | null> {
    const found = this.assignmentSubmissions.get(id);
    return found ? { ...found } : null;
  }

  public async findUserAssignmentSubmission(
    userId: string,
    assignmentId: string,
  ): Promise<StoredAssignmentSubmissionRecord | null> {
    for (const sub of this.assignmentSubmissions.values()) {
      if (sub.userId === userId && sub.assignmentId === assignmentId) {
        return { ...sub };
      }
    }
    return null;
  }

  public async listUserAssignmentSubmissionsForCourses(
    userId: string,
    courseIds: string[],
  ): Promise<StoredAssignmentSubmissionRecord[]> {
    const set = new Set(courseIds);
    return [...this.assignmentSubmissions.values()]
      .filter((s) => s.userId === userId && set.has(s.courseId))
      .map((s) => ({ ...s }));
  }

  public async listCourseAssignmentSubmissions(
    courseId: string,
  ): Promise<StoredAssignmentSubmissionRecord[]> {
    return [...this.assignmentSubmissions.values()]
      .filter((s) => s.courseId === courseId)
      .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime())
      .map((s) => ({ ...s }));
  }

  public async upsertAssignmentSubmission(input: {
    courseId: string;
    assignmentId: string;
    lessonId: string;
    userId: string;
    enrollmentId: string;
    textResponse: string;
    attachmentStorageKey: string | null;
    attachmentFilename: string | null;
    attachmentMimeType: string | null;
    submittedAt: Date;
  }): Promise<StoredAssignmentSubmissionRecord> {
    const existing = await this.findUserAssignmentSubmission(input.userId, input.assignmentId);
    const record: StoredAssignmentSubmissionRecord = {
      id: existing?.id ?? new mongoose.Types.ObjectId().toString(),
      courseId: input.courseId,
      assignmentId: input.assignmentId,
      lessonId: input.lessonId,
      userId: input.userId,
      enrollmentId: input.enrollmentId,
      textResponse: input.textResponse,
      attachmentStorageKey: input.attachmentStorageKey,
      attachmentFilename: input.attachmentFilename,
      attachmentMimeType: input.attachmentMimeType,
      status: "submitted",
      score: null,
      feedback: "",
      gradedBy: null,
      submittedAt: input.submittedAt,
      gradedAt: null,
    };
    this.assignmentSubmissions.set(record.id, record);
    return { ...record };
  }

  public async gradeAssignmentSubmission(input: {
    submissionId: string;
    status: AssignmentSubmissionStatus;
    score: number | null;
    feedback: string;
    gradedBy: string;
    gradedAt: Date;
  }): Promise<StoredAssignmentSubmissionRecord | null> {
    const existing = this.assignmentSubmissions.get(input.submissionId);
    if (!existing) return null;
    existing.status = input.status;
    existing.score = input.score;
    existing.feedback = input.feedback;
    existing.gradedBy = input.gradedBy;
    existing.gradedAt = input.gradedAt;
    return { ...existing };
  }

  public async findCertificateByEnrollmentId(
    enrollmentId: string,
  ): Promise<StoredCertificateRecord | null> {
    for (const cert of this.certificates.values()) {
      if (cert.enrollmentId === enrollmentId) {
        const course = await this.courseRepo.findCourseById(cert.courseId);
        return { ...cert, ...(course ? { courseSlug: course.slug } : {}) };
      }
    }
    return null;
  }

  public async findCertificateByNumber(
    certificateNumber: string,
  ): Promise<StoredCertificateRecord | null> {
    const normalized = certificateNumber.trim().toUpperCase();
    for (const cert of this.certificates.values()) {
      if (cert.certificateNumber === normalized) {
        const course = await this.courseRepo.findCourseById(cert.courseId);
        return { ...cert, ...(course ? { courseSlug: course.slug } : {}) };
      }
    }
    return null;
  }

  public async listUserCertificates(userId: string): Promise<StoredCertificateRecord[]> {
    const owned = [...this.certificates.values()]
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.issuedAt.getTime() - a.issuedAt.getTime());
    const out: StoredCertificateRecord[] = [];
    for (const cert of owned) {
      const course = await this.courseRepo.findCourseById(cert.courseId);
      out.push({ ...cert, ...(course ? { courseSlug: course.slug } : {}) });
    }
    return out;
  }

  public async createCertificate(input: {
    certificateNumber: string;
    userId: string;
    courseId: string;
    enrollmentId: string;
    learnerNameSnapshot: string;
    courseTitleSnapshot: string;
    instructorNameSnapshot: string;
    issuedAt: Date;
  }): Promise<StoredCertificateRecord> {
    const record: StoredCertificateRecord = {
      id: new mongoose.Types.ObjectId().toString(),
      certificateNumber: input.certificateNumber,
      userId: input.userId,
      courseId: input.courseId,
      enrollmentId: input.enrollmentId,
      learnerNameSnapshot: input.learnerNameSnapshot,
      courseTitleSnapshot: input.courseTitleSnapshot,
      instructorNameSnapshot: input.instructorNameSnapshot,
      issuedAt: input.issuedAt,
      isValid: true,
    };
    this.certificates.set(record.id, record);
    const course = await this.courseRepo.findCourseById(input.courseId);
    return { ...record, ...(course ? { courseSlug: course.slug } : {}) };
  }

  public async revokeCertificatesForCourseUser(userId: string, courseId: string): Promise<void> {
    for (const cert of this.certificates.values()) {
      if (cert.userId === userId && cert.courseId === courseId && cert.isValid) {
        cert.isValid = false;
      }
    }
  }

  public async setCertificateValidity(
    certificateId: string,
    isValid: boolean,
    reason?: string | null,
  ): Promise<StoredCertificateRecord | null> {
    const cert = this.certificates.get(certificateId);
    if (!cert) return null;
    cert.isValid = isValid;
    cert.revokedAt = isValid ? null : new Date();
    cert.revocationReason = isValid ? null : (reason ?? null);
    return { ...cert };
  }

  public async listAllCertificatesAdmin(
    query: { q?: string; limit?: number } = {},
  ): Promise<StoredCertificateRecord[]> {
    const q = query.q?.trim().toLowerCase() ?? "";
    return [...this.certificates.values()]
      .filter((c) =>
        q
          ? c.certificateNumber.toLowerCase().includes(q) ||
            c.learnerNameSnapshot.toLowerCase().includes(q) ||
            c.courseTitleSnapshot.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => b.issuedAt.getTime() - a.issuedAt.getTime())
      .slice(0, query.limit ?? 100)
      .map((c) => ({ ...c }));
  }
}
