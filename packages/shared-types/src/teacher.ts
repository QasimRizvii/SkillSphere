export type TeacherApplicationStatus =
  "draft" | "submitted" | "under_review" | "changes_requested" | "approved" | "rejected";

export type VerificationDocumentType = "id_proof" | "degree" | "certificate" | "cv" | "other";

export type ApplicationReviewAction = "approve" | "reject" | "request_changes" | "start_review";

export interface QualificationItem {
  title: string;
  institution: string;
  year: number;
}

export interface TeachingExperienceItem {
  role: string;
  organization: string;
  startYear: number;
  endYear: number | null;
  description: string;
}

export interface VerificationDocumentDto {
  documentId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  documentType: VerificationDocumentType;
  uploadedAt: string;
}

export interface ApplicationDecisionHistoryItem {
  action:
    | "created"
    | "updated"
    | "submitted"
    | "document_uploaded"
    | "document_removed"
    | "start_review"
    | "approve"
    | "reject"
    | "request_changes";
  actorId: string;
  note: string;
  createdAt: string;
}

export interface TeacherApplicationDto {
  id: string;
  userId: string;
  applicantName?: string;
  applicantEmail?: string;
  status: TeacherApplicationStatus;
  headline: string;
  bio: string;
  expertiseAreas: string[];
  languages: string[];
  yearsOfExperience: number;
  qualifications: QualificationItem[];
  experience: TeachingExperienceItem[];
  portfolioUrl: string | null;
  linkedinUrl: string | null;
  documents: VerificationDocumentDto[];
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNotes: string;
  rejectionReason: string;
  decisionHistory: ApplicationDecisionHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

export interface TeacherProfileDto {
  id: string;
  userId: string;
  displayName: string;
  headline: string;
  bio: string;
  expertiseAreas: string[];
  languages: string[];
  qualificationsSummary: string;
  isVerifiedEducator: boolean;
  customCommissionPercent?: number | null;
  approvedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationReviewActionDto {
  action: ApplicationReviewAction;
  notes?: string;
}

export interface TeacherApplicationMePayload {
  application: TeacherApplicationDto | null;
  teacherProfile: TeacherProfileDto | null;
}

export interface AuditLogDto {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}
