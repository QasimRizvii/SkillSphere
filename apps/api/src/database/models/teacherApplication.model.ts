import type {
  ApplicationDecisionHistoryItem,
  QualificationItem,
  TeacherApplicationStatus,
  TeachingExperienceItem,
  VerificationDocumentType,
} from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface StoredVerificationDocument {
  documentId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  documentType: VerificationDocumentType;
  uploadedAt: Date;
}

export interface StoredDecisionHistoryRecord {
  action: ApplicationDecisionHistoryItem["action"];
  actorId: string;
  note: string;
  createdAt: Date;
}

export interface TeacherApplicationDocument {
  userId: Types.ObjectId;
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
  documents: StoredVerificationDocument[];
  submittedAt: Date | null;
  reviewedAt: Date | null;
  reviewedBy: Types.ObjectId | null;
  reviewNotes: string;
  rejectionReason: string;
  decisionHistory: StoredDecisionHistoryRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedTeacherApplicationDocument = HydratedDocument<TeacherApplicationDocument>;

const qualificationSchema = new Schema<QualificationItem>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    institution: { type: String, required: true, trim: true, maxlength: 120 },
    year: { type: Number, required: true },
  },
  { _id: false },
);

const experienceSchema = new Schema<TeachingExperienceItem>(
  {
    role: { type: String, required: true, trim: true, maxlength: 120 },
    organization: { type: String, required: true, trim: true, maxlength: 120 },
    startYear: { type: Number, required: true },
    endYear: { type: Number, default: null },
    description: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { _id: false },
);

const verificationDocumentSchema = new Schema<StoredVerificationDocument>(
  {
    documentId: { type: String, required: true },
    originalName: { type: String, required: true, trim: true, maxlength: 255 },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    storageKey: { type: String, required: true },
    documentType: {
      type: String,
      enum: ["id_proof", "degree", "certificate", "cv", "other"],
      required: true,
    },
    uploadedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const decisionHistorySchema = new Schema<StoredDecisionHistoryRecord>(
  {
    action: {
      type: String,
      enum: [
        "created",
        "updated",
        "submitted",
        "document_uploaded",
        "document_removed",
        "start_review",
        "approve",
        "reject",
        "request_changes",
      ],
      required: true,
    },
    actorId: { type: String, required: true },
    note: { type: String, trim: true, maxlength: 1000, default: "" },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const teacherApplicationSchema = new Schema<TeacherApplicationDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ["draft", "submitted", "under_review", "changes_requested", "approved", "rejected"],
      default: "draft",
      required: true,
    },
    headline: { type: String, required: true, trim: true, maxlength: 140 },
    bio: { type: String, required: true, trim: true, maxlength: 2000 },
    expertiseAreas: { type: [String], default: [] },
    languages: { type: [String], default: [] },
    yearsOfExperience: { type: Number, required: true, min: 0, max: 60, default: 0 },
    qualifications: { type: [qualificationSchema], default: [] },
    experience: { type: [experienceSchema], default: [] },
    portfolioUrl: { type: String, trim: true, default: null },
    linkedinUrl: { type: String, trim: true, default: null },
    documents: { type: [verificationDocumentSchema], default: [] },
    submittedAt: { type: Date, default: null },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewNotes: { type: String, trim: true, maxlength: 1000, default: "" },
    rejectionReason: { type: String, trim: true, maxlength: 1000, default: "" },
    decisionHistory: { type: [decisionHistorySchema], default: [] },
  },
  {
    collection: "teacherApplications",
    timestamps: true,
  },
);

teacherApplicationSchema.index({ status: 1, submittedAt: -1 });

export const TeacherApplicationModel: Model<TeacherApplicationDocument> =
  (mongoose.models.TeacherApplication as Model<TeacherApplicationDocument> | undefined) ??
  mongoose.model<TeacherApplicationDocument>("TeacherApplication", teacherApplicationSchema);
