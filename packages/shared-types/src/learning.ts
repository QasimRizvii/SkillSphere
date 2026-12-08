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

export interface QuizQuestionDto {
  questionId: string;
  prompt: string;
  options: string[];
}

export interface TeacherQuizQuestionDto extends QuizQuestionDto {
  correctOptionIndex: number;
  explanation?: string;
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
  questions: QuizQuestionDto[];
  attemptsUsed: number;
  passed: boolean;
  bestScorePercent: number | null;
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
  questions: TeacherQuizQuestionDto[];
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentAttemptFeedbackDto {
  questionId: string;
  selectedOptionIndex: number;
  isCorrect: boolean;
  correctOptionIndex: number;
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

export interface PendingAssignmentSummaryDto {
  assignmentId: string;
  title: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  dueAt: string | null;
  status: "pending" | "submitted" | "graded";
}

export interface StudentLearningDashboardDto {
  enrollments: EnrollmentDto[];
  recentLessons: RecentLessonActivityDto[];
  recentQuizResults: RecentQuizResultDto[];
  pendingAssignments: PendingAssignmentSummaryDto[];
  certificates: CertificateDto[];
}
