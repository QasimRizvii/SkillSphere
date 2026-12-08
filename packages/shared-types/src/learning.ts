import type { CourseLevel, LessonType } from "./course.js";

export type EnrollmentStatus = "active" | "completed" | "revoked";

export interface ModuleProgressSummaryDto {
  sectionId: string;
  title: string;
  totalLessons: number;
  completedLessons: number;
  requiredLessons: number;
  completedRequiredLessons: number;
  progressPercent: number;
  isCompleted: boolean;
}

export interface EnrollmentDto {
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
  enrolledAt: string;
  lastAccessedAt: string;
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
  completedAt: string | null;
  certificateId: string | null;
  certificateNumber?: string | null;
}

export interface LessonProgressDto {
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
  startedAt?: string | null;
  completedAt: string | null;
  updatedAt: string;
}

export interface CourseProgressSummaryDto {
  enrollment: EnrollmentDto;
  lessonProgress: LessonProgressDto[];
}

export type QuizQuestionType = "single_choice" | "multiple_select" | "true_false" | "short_answer";

export interface QuizQuestionDto {
  questionId: string;
  type?: QuizQuestionType;
  prompt: string;
  options: string[];
}

export interface TeacherQuizQuestionDto extends QuizQuestionDto {
  correctOptionIndex: number;
  correctOptionIndices?: number[];
  acceptedAnswers?: string[];
  explanation?: string;
}

export interface AssessmentAttemptSummaryDto {
  attemptNumber: number;
  scorePercent: number;
  passed: boolean;
  durationSeconds?: number | null;
  timedOut?: boolean;
  submittedAt: string;
}

export interface AssessmentDto {
  id: string;
  courseId: string;
  sectionId: string;
  lessonId: string;
  title: string;
  description: string;
  passingScorePercent: number;
  maxAttempts: number | null;
  timeLimitMinutes?: number | null;
  questions: QuizQuestionDto[];
  attemptsUsed: number;
  passed: boolean;
  bestScorePercent: number | null;
  attemptHistory?: AssessmentAttemptSummaryDto[];
}

export interface TeacherAssessmentDto {
  id: string;
  courseId: string;
  sectionId: string;
  lessonId: string;
  title: string;
  description: string;
  passingScorePercent: number;
  maxAttempts: number | null;
  timeLimitMinutes?: number | null;
  questions: TeacherQuizQuestionDto[];
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentAttemptFeedbackDto {
  questionId: string;
  type?: QuizQuestionType;
  selectedOptionIndex: number;
  selectedOptionIndices?: number[];
  shortAnswerText?: string | null;
  isCorrect: boolean;
  correctOptionIndex: number;
  correctOptionIndices?: number[];
  acceptedAnswers?: string[];
  explanation?: string;
}

export interface CertificateDto {
  id: string;
  certificateNumber: string;
  userId: string;
  courseId: string;
  courseSlug?: string;
  enrollmentId: string;
  learnerNameSnapshot: string;
  courseTitleSnapshot: string;
  instructorNameSnapshot: string;
  issuedAt: string;
  isValid: boolean;
}

export interface CertificateVerificationDto {
  certificateNumber: string;
  learnerNameSnapshot: string;
  courseTitleSnapshot: string;
  instructorNameSnapshot: string;
  issuedAt: string;
  isValid: boolean;
  revokedAt?: string | null;
  revocationReason?: string | null;
}

export interface AssessmentAttemptResultDto {
  id: string;
  assessmentId: string;
  userId: string;
  courseId: string;
  attemptNumber: number;
  scorePercent: number;
  passed: boolean;
  passingScorePercent: number;
  durationSeconds?: number | null;
  timedOut?: boolean;
  submittedAt: string;
  feedback: AssessmentAttemptFeedbackDto[];
  enrollment: EnrollmentDto;
  certificateIssued?: CertificateDto | null;
}

export interface TeacherLessonEngagementDto {
  lessonId: string;
  title: string;
  completedCount: number;
}

export interface TeacherQuizPassRateDto {
  lessonId: string;
  title: string;
  totalAttempts: number;
  passedAttempts: number;
  passRatePercent: number;
}

export interface TeacherCourseEngagementDto {
  courseId: string;
  courseTitle: string;
  enrolledCount: number;
  completedCount: number;
  averageCompletionPercent: number;
  lessonCompletionBreakdown: TeacherLessonEngagementDto[];
  quizPassRates: TeacherQuizPassRateDto[];
}

export interface RecentLessonActivityDto {
  lessonId: string;
  lessonTitle: string;
  lessonType: LessonType;
  sectionTitle: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  isCompleted: boolean;
  lastPositionSeconds: number;
  durationMinutes: number;
  updatedAt: string;
}

export interface RecentQuizResultDto {
  attemptId: string;
  assessmentId: string;
  assessmentTitle: string;
  lessonId: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  scorePercent: number;
  passingScorePercent: number;
  passed: boolean;
  attemptNumber: number;
  submittedAt: string;
}

export type AssignmentSubmissionStatus = "submitted" | "graded" | "needs_revision";

export interface AssignmentDto {
  id: string;
  courseId: string;
  sectionId: string;
  lessonId: string;
  title: string;
  instructions: string;
  dueAt: string | null;
  maxPoints: number;
  allowFileUpload: boolean;
  allowTextSubmission: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentSubmissionDto {
  id: string;
  courseId: string;
  assignmentId: string;
  lessonId: string;
  userId: string;
  studentName?: string;
  studentEmail?: string;
  assignmentTitle?: string;
  enrollmentId: string;
  textResponse: string;
  attachmentFilename: string | null;
  attachmentMimeType: string | null;
  hasAttachment: boolean;
  status: AssignmentSubmissionStatus;
  score: number | null;
  maxPoints?: number;
  feedback: string;
  submittedAt: string;
  gradedAt: string | null;
}

export interface LearnerAssignmentViewDto {
  assignment: AssignmentDto;
  mySubmission: AssignmentSubmissionDto | null;
}

export interface PendingAssignmentSummaryDto {
  assignmentId: string;
  lessonId?: string;
  title: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  dueAt: string | null;
  maxPoints?: number;
  score?: number | null;
  status: "pending" | AssignmentSubmissionStatus;
}

export interface StudentLearningDashboardDto {
  enrollments: EnrollmentDto[];
  recentLessons: RecentLessonActivityDto[];
  recentQuizResults: RecentQuizResultDto[];
  pendingAssignments: PendingAssignmentSummaryDto[];
  certificates: CertificateDto[];
}
