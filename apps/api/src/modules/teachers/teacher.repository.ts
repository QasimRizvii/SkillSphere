import crypto from "node:crypto";
import type {
  ApplicationDecisionHistoryItem,
  AuditLogDto,
  PaginatedResult,
  QualificationItem,
  TeacherApplicationDto,
  TeacherApplicationStatus,
  TeacherCapabilityStatus,
  TeacherProfileDto,
  TeachingExperienceItem,
  VerificationDocumentType,
} from "@skillsphere/shared-types";
import type {
  AdminTeacherApplicationsQuery,
  UpsertTeacherApplicationInput,
} from "@skillsphere/validation";
import mongoose from "mongoose";
import {
  AuditLogModel,
  type StoredDecisionHistoryRecord,
  type StoredVerificationDocument,
  TeacherApplicationModel,
  TeacherProfileModel,
  UserModel,
} from "../../database/models/index.js";
import type { InMemoryAuthRepository } from "../auth/auth.repository.js";

export interface StoredTeacherApplicationRecord {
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
  documents: StoredVerificationDocument[];
  submittedAt: Date | null;
  reviewedAt: Date | null;
  reviewedBy: string | null;
  reviewNotes: string;
  rejectionReason: string;
  decisionHistory: StoredDecisionHistoryRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredTeacherProfileRecord {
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
  approvedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredAuditLogRecord {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export function toTeacherApplicationDto(
  record: StoredTeacherApplicationRecord,
): TeacherApplicationDto {
  return {
    id: record.id,
    userId: record.userId,
    ...(record.applicantName !== undefined ? { applicantName: record.applicantName } : {}),
    ...(record.applicantEmail !== undefined ? { applicantEmail: record.applicantEmail } : {}),
    status: record.status,
    headline: record.headline,
    bio: record.bio,
    expertiseAreas: [...record.expertiseAreas],
    languages: [...record.languages],
    yearsOfExperience: record.yearsOfExperience,
    qualifications: record.qualifications.map((q) => ({ ...q })),
    experience: record.experience.map((e) => ({ ...e })),
    portfolioUrl: record.portfolioUrl,
    linkedinUrl: record.linkedinUrl,
    documents: record.documents.map((doc) => ({
      documentId: doc.documentId,
      originalName: doc.originalName,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      documentType: doc.documentType,
      uploadedAt: doc.uploadedAt.toISOString(),
    })),
    submittedAt: record.submittedAt ? record.submittedAt.toISOString() : null,
    reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
    reviewedBy: record.reviewedBy,
    reviewNotes: record.reviewNotes,
    rejectionReason: record.rejectionReason,
    decisionHistory: record.decisionHistory.map((item) => ({
      action: item.action,
      actorId: item.actorId,
      note: item.note,
      createdAt: item.createdAt.toISOString(),
    })),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toTeacherProfileDto(record: StoredTeacherProfileRecord): TeacherProfileDto {
  return {
    id: record.id,
    userId: record.userId,
    displayName: record.displayName,
    headline: record.headline,
    bio: record.bio,
    expertiseAreas: [...record.expertiseAreas],
    languages: [...record.languages],
    qualificationsSummary: record.qualificationsSummary,
    isVerifiedEducator: record.isVerifiedEducator,
    customCommissionPercent: record.customCommissionPercent ?? null,
    approvedAt: record.approvedAt.toISOString(),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toAuditLogDto(record: StoredAuditLogRecord): AuditLogDto {
  return {
    id: record.id,
    actorId: record.actorId,
    action: record.action,
    targetType: record.targetType,
    targetId: record.targetId,
    metadata: { ...record.metadata },
    createdAt: record.createdAt.toISOString(),
  };
}

export interface ITeacherRepository {
  findApplicationByUserId(userId: string): Promise<StoredTeacherApplicationRecord | null>;
  findApplicationById(applicationId: string): Promise<StoredTeacherApplicationRecord | null>;
  createApplication(
    userId: string,
    input: UpsertTeacherApplicationInput,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord>;
  updateApplication(
    applicationId: string,
    input: UpsertTeacherApplicationInput,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null>;
  addDocument(
    applicationId: string,
    doc: StoredVerificationDocument,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null>;
  removeDocument(
    applicationId: string,
    documentId: string,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null>;
  submitApplication(
    applicationId: string,
    userId: string,
    submittedAt: Date,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null>;
  listApplications(
    query: AdminTeacherApplicationsQuery,
  ): Promise<PaginatedResult<TeacherApplicationDto>>;
  applyAdminDecision(input: {
    applicationId: string;
    userId: string;
    adminId: string;
    nextStatus: TeacherApplicationStatus;
    nextUserTeacherStatus: TeacherCapabilityStatus;
    grantTeacherCapability: boolean;
    reviewNotes: string;
    rejectionReason: string;
    reviewedAt: Date | null;
    historyEntry: StoredDecisionHistoryRecord;
    teacherProfileInput?: {
      displayName: string;
      headline: string;
      bio: string;
      expertiseAreas: string[];
      languages: string[];
      qualificationsSummary: string;
      approvedAt: Date;
    };
  }): Promise<{
    application: StoredTeacherApplicationRecord;
    teacherProfile: StoredTeacherProfileRecord | null;
  } | null>;
  findTeacherProfileByUserId(userId: string): Promise<StoredTeacherProfileRecord | null>;
  createAuditLog(input: {
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata?: Record<string, unknown>;
  }): Promise<StoredAuditLogRecord>;
  listAuditLogsForTarget(targetType: string, targetId: string): Promise<StoredAuditLogRecord[]>;
}

function isPopulatedApplicantUser(
  value:
    mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId; fullName?: string; email?: string },
): value is { _id: mongoose.Types.ObjectId; fullName?: string; email?: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "_id" in value &&
    ("fullName" in value || "email" in value)
  );
}

function mapMongoApplication(doc: {
  _id: mongoose.Types.ObjectId;
  userId:
    mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId; fullName?: string; email?: string };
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
  reviewedBy: mongoose.Types.ObjectId | null;
  reviewNotes: string;
  rejectionReason: string;
  decisionHistory: StoredDecisionHistoryRecord[];
  createdAt: Date;
  updatedAt: Date;
}): StoredTeacherApplicationRecord {
  const populatedUser = isPopulatedApplicantUser(doc.userId) ? doc.userId : null;

  return {
    id: doc._id.toString(),
    userId: populatedUser ? populatedUser._id.toString() : doc.userId.toString(),
    ...(populatedUser?.fullName ? { applicantName: populatedUser.fullName } : {}),
    ...(populatedUser?.email ? { applicantEmail: populatedUser.email } : {}),
    status: doc.status,
    headline: doc.headline,
    bio: doc.bio,
    expertiseAreas: doc.expertiseAreas,
    languages: doc.languages,
    yearsOfExperience: doc.yearsOfExperience,
    qualifications: doc.qualifications,
    experience: doc.experience,
    portfolioUrl: doc.portfolioUrl,
    linkedinUrl: doc.linkedinUrl,
    documents: doc.documents,
    submittedAt: doc.submittedAt,
    reviewedAt: doc.reviewedAt,
    reviewedBy: doc.reviewedBy ? doc.reviewedBy.toString() : null,
    reviewNotes: doc.reviewNotes,
    rejectionReason: doc.rejectionReason,
    decisionHistory: doc.decisionHistory,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapMongoTeacherProfile(doc: {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  displayName: string;
  headline: string;
  bio: string;
  expertiseAreas: string[];
  languages: string[];
  qualificationsSummary: string;
  isVerifiedEducator: boolean;
  customCommissionPercent?: number | null;
  approvedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}): StoredTeacherProfileRecord {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    displayName: doc.displayName,
    headline: doc.headline,
    bio: doc.bio,
    expertiseAreas: doc.expertiseAreas,
    languages: doc.languages,
    qualificationsSummary: doc.qualificationsSummary,
    isVerifiedEducator: doc.isVerifiedEducator,
    customCommissionPercent: doc.customCommissionPercent ?? null,
    approvedAt: doc.approvedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export class MongoTeacherRepository implements ITeacherRepository {
  public async findApplicationByUserId(
    userId: string,
  ): Promise<StoredTeacherApplicationRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const doc = await TeacherApplicationModel.findOne({ userId })
      .populate("userId", "fullName email")
      .lean();
    return doc ? mapMongoApplication(doc) : null;
  }

  public async findApplicationById(
    applicationId: string,
  ): Promise<StoredTeacherApplicationRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(applicationId)) return null;
    const doc = await TeacherApplicationModel.findById(applicationId)
      .populate("userId", "fullName email")
      .lean();
    return doc ? mapMongoApplication(doc) : null;
  }

  public async createApplication(
    userId: string,
    input: UpsertTeacherApplicationInput,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord> {
    const created = await TeacherApplicationModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      status: "draft",
      headline: input.headline,
      bio: input.bio,
      expertiseAreas: input.expertiseAreas,
      languages: input.languages,
      yearsOfExperience: input.yearsOfExperience,
      qualifications: input.qualifications,
      experience: input.experience,
      portfolioUrl: input.portfolioUrl || null,
      linkedinUrl: input.linkedinUrl || null,
      decisionHistory: [historyEntry],
    });
    const hydrated = await this.findApplicationById(created._id.toString());
    return hydrated ?? mapMongoApplication(created.toObject());
  }

  public async updateApplication(
    applicationId: string,
    input: UpsertTeacherApplicationInput,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null> {
    const updated = await TeacherApplicationModel.findByIdAndUpdate(
      applicationId,
      {
        $set: {
          headline: input.headline,
          bio: input.bio,
          expertiseAreas: input.expertiseAreas,
          languages: input.languages,
          yearsOfExperience: input.yearsOfExperience,
          qualifications: input.qualifications,
          experience: input.experience,
          portfolioUrl: input.portfolioUrl || null,
          linkedinUrl: input.linkedinUrl || null,
        },
        $push: { decisionHistory: historyEntry },
      },
      { new: true, runValidators: true },
    )
      .populate("userId", "fullName email")
      .lean();
    return updated ? mapMongoApplication(updated) : null;
  }

  public async addDocument(
    applicationId: string,
    doc: StoredVerificationDocument,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null> {
    const updated = await TeacherApplicationModel.findByIdAndUpdate(
      applicationId,
      {
        $push: {
          documents: doc,
          decisionHistory: historyEntry,
        },
      },
      { new: true },
    )
      .populate("userId", "fullName email")
      .lean();
    return updated ? mapMongoApplication(updated) : null;
  }

  public async removeDocument(
    applicationId: string,
    documentId: string,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null> {
    const updated = await TeacherApplicationModel.findByIdAndUpdate(
      applicationId,
      {
        $pull: { documents: { documentId } },
        $push: { decisionHistory: historyEntry },
      },
      { new: true },
    )
      .populate("userId", "fullName email")
      .lean();
    return updated ? mapMongoApplication(updated) : null;
  }

  public async submitApplication(
    applicationId: string,
    userId: string,
    submittedAt: Date,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null> {
    const updated = await TeacherApplicationModel.findByIdAndUpdate(
      applicationId,
      {
        $set: { status: "submitted", submittedAt },
        $push: { decisionHistory: historyEntry },
      },
      { new: true },
    )
      .populate("userId", "fullName email")
      .lean();

    if (updated) {
      await UserModel.updateOne({ _id: userId }, { $set: { teacherStatus: "pending" } });
    }
    return updated ? mapMongoApplication(updated) : null;
  }

  public async listApplications(
    query: AdminTeacherApplicationsQuery,
  ): Promise<PaginatedResult<TeacherApplicationDto>> {
    const filter: Record<string, unknown> = {};
    if (query.status !== "all") {
      filter.status = query.status;
    }

    if (query.search) {
      const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      const matchingUsers = await UserModel.find({
        $or: [{ fullName: regex }, { email: regex }],
      })
        .select("_id")
        .lean();
      const userIds = matchingUsers.map((u) => u._id);

      filter.$or = [
        { headline: regex },
        { expertiseAreas: regex },
        ...(userIds.length > 0 ? [{ userId: { $in: userIds } }] : []),
      ];
    }

    const totalItems = await TeacherApplicationModel.countDocuments(filter);
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);
    const skip = (query.page - 1) * query.limit;

    const docs = await TeacherApplicationModel.find(filter)
      .populate("userId", "fullName email")
      .sort({ submittedAt: -1, updatedAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean();

    return {
      items: docs.map((doc) => toTeacherApplicationDto(mapMongoApplication(doc))),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1 && totalPages > 0,
      },
    };
  }

  public async applyAdminDecision(input: {
    applicationId: string;
    userId: string;
    adminId: string;
    nextStatus: TeacherApplicationStatus;
    nextUserTeacherStatus: TeacherCapabilityStatus;
    grantTeacherCapability: boolean;
    reviewNotes: string;
    rejectionReason: string;
    reviewedAt: Date | null;
    historyEntry: StoredDecisionHistoryRecord;
    teacherProfileInput?: {
      displayName: string;
      headline: string;
      bio: string;
      expertiseAreas: string[];
      languages: string[];
      qualificationsSummary: string;
      approvedAt: Date;
    };
  }): Promise<{
    application: StoredTeacherApplicationRecord;
    teacherProfile: StoredTeacherProfileRecord | null;
  } | null> {
    const runWork = async (session?: mongoose.ClientSession) => {
      const updatedApp = await TeacherApplicationModel.findByIdAndUpdate(
        input.applicationId,
        {
          $set: {
            status: input.nextStatus,
            reviewedBy: new mongoose.Types.ObjectId(input.adminId),
            reviewedAt: input.reviewedAt,
            reviewNotes: input.reviewNotes,
            rejectionReason: input.rejectionReason,
          },
          $push: { decisionHistory: input.historyEntry },
        },
        { new: true, session },
      )
        .populate("userId", "fullName email")
        .lean();

      if (!updatedApp) {
        return null;
      }

      await UserModel.updateOne(
        { _id: input.userId },
        {
          $set: {
            teacherStatus: input.nextUserTeacherStatus,
            "capabilities.teacher": input.grantTeacherCapability,
          },
        },
        { session },
      );

      let profile: StoredTeacherProfileRecord | null = null;
      if (input.grantTeacherCapability && input.teacherProfileInput) {
        const upsertedProfile = await TeacherProfileModel.findOneAndUpdate(
          { userId: new mongoose.Types.ObjectId(input.userId) },
          {
            $set: {
              displayName: input.teacherProfileInput.displayName,
              headline: input.teacherProfileInput.headline,
              bio: input.teacherProfileInput.bio,
              expertiseAreas: input.teacherProfileInput.expertiseAreas,
              languages: input.teacherProfileInput.languages,
              qualificationsSummary: input.teacherProfileInput.qualificationsSummary,
              isVerifiedEducator: true,
              approvedAt: input.teacherProfileInput.approvedAt,
            },
          },
          { upsert: true, new: true, session },
        ).lean();
        if (upsertedProfile) {
          profile = mapMongoTeacherProfile(upsertedProfile);
        }
      }

      return {
        application: mapMongoApplication(updatedApp),
        teacherProfile: profile,
      };
    };

    try {
      const session = await mongoose.startSession();
      try {
        let txResult: Awaited<ReturnType<typeof runWork>> = null;
        await session.withTransaction(async () => {
          txResult = await runWork(session);
        });
        return txResult;
      } finally {
        await session.endSession();
      }
    } catch {
      // Fallback for standalone MongoDB instances without replica-set transactions
      return runWork();
    }
  }

  public async findTeacherProfileByUserId(
    userId: string,
  ): Promise<StoredTeacherProfileRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const doc = await TeacherProfileModel.findOne({ userId }).lean();
    return doc ? mapMongoTeacherProfile(doc) : null;
  }

  public async createAuditLog(input: {
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata?: Record<string, unknown>;
  }): Promise<StoredAuditLogRecord> {
    const created = await AuditLogModel.create({
      actorId: new mongoose.Types.ObjectId(input.actorId),
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      metadata: input.metadata ?? {},
    });
    return {
      id: created._id.toString(),
      actorId: created.actorId?.toString() ?? "",
      action: created.action,
      targetType: created.targetType,
      targetId: created.targetId,
      metadata: (created.metadata as Record<string, unknown>) ?? {},
      createdAt: created.createdAt,
    };
  }

  public async listAuditLogsForTarget(
    targetType: string,
    targetId: string,
  ): Promise<StoredAuditLogRecord[]> {
    const docs = await AuditLogModel.find({ targetType, targetId }).sort({ createdAt: -1 }).lean();
    return docs.map((doc) => ({
      id: doc._id.toString(),
      actorId: doc.actorId?.toString() ?? "",
      action: doc.action,
      targetType: doc.targetType,
      targetId: doc.targetId,
      metadata: (doc.metadata as Record<string, unknown>) ?? {},
      createdAt: doc.createdAt,
    }));
  }
}

export class InMemoryTeacherRepository implements ITeacherRepository {
  public readonly applications = new Map<string, StoredTeacherApplicationRecord>();
  public readonly profiles = new Map<string, StoredTeacherProfileRecord>();
  public readonly auditLogs: StoredAuditLogRecord[] = [];

  constructor(private readonly authRepo: InMemoryAuthRepository) {}

  private enrichApplicant(record: StoredTeacherApplicationRecord): StoredTeacherApplicationRecord {
    const user = this.authRepo.users.get(record.userId);
    return {
      ...record,
      expertiseAreas: [...record.expertiseAreas],
      languages: [...record.languages],
      qualifications: record.qualifications.map((q) => ({ ...q })),
      experience: record.experience.map((e) => ({ ...e })),
      documents: record.documents.map((d) => ({ ...d })),
      decisionHistory: record.decisionHistory.map((h) => ({ ...h })),
      ...(user ? { applicantName: user.fullName, applicantEmail: user.email } : {}),
    };
  }

  public async findApplicationByUserId(
    userId: string,
  ): Promise<StoredTeacherApplicationRecord | null> {
    for (const app of this.applications.values()) {
      if (app.userId === userId) {
        return this.enrichApplicant(app);
      }
    }
    return null;
  }

  public async findApplicationById(
    applicationId: string,
  ): Promise<StoredTeacherApplicationRecord | null> {
    const app = this.applications.get(applicationId);
    return app ? this.enrichApplicant(app) : null;
  }

  public async createApplication(
    userId: string,
    input: UpsertTeacherApplicationInput,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord> {
    const now = new Date();
    const record: StoredTeacherApplicationRecord = {
      id: new mongoose.Types.ObjectId().toString(),
      userId,
      status: "draft",
      headline: input.headline,
      bio: input.bio,
      expertiseAreas: [...input.expertiseAreas],
      languages: [...input.languages],
      yearsOfExperience: input.yearsOfExperience,
      qualifications: input.qualifications.map((q) => ({ ...q })),
      experience: input.experience.map((e) => ({ ...e })),
      portfolioUrl: input.portfolioUrl || null,
      linkedinUrl: input.linkedinUrl || null,
      documents: [],
      submittedAt: null,
      reviewedAt: null,
      reviewedBy: null,
      reviewNotes: "",
      rejectionReason: "",
      decisionHistory: [historyEntry],
      createdAt: now,
      updatedAt: now,
    };
    this.applications.set(record.id, record);
    return this.enrichApplicant(record);
  }

  public async updateApplication(
    applicationId: string,
    input: UpsertTeacherApplicationInput,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null> {
    const app = this.applications.get(applicationId);
    if (!app) return null;
    app.headline = input.headline;
    app.bio = input.bio;
    app.expertiseAreas = [...input.expertiseAreas];
    app.languages = [...input.languages];
    app.yearsOfExperience = input.yearsOfExperience;
    app.qualifications = input.qualifications.map((q) => ({ ...q }));
    app.experience = input.experience.map((e) => ({ ...e }));
    app.portfolioUrl = input.portfolioUrl || null;
    app.linkedinUrl = input.linkedinUrl || null;
    app.decisionHistory.push(historyEntry);
    app.updatedAt = new Date();
    return this.enrichApplicant(app);
  }

  public async addDocument(
    applicationId: string,
    doc: StoredVerificationDocument,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null> {
    const app = this.applications.get(applicationId);
    if (!app) return null;
    app.documents.push(doc);
    app.decisionHistory.push(historyEntry);
    app.updatedAt = new Date();
    return this.enrichApplicant(app);
  }

  public async removeDocument(
    applicationId: string,
    documentId: string,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null> {
    const app = this.applications.get(applicationId);
    if (!app) return null;
    app.documents = app.documents.filter((d) => d.documentId !== documentId);
    app.decisionHistory.push(historyEntry);
    app.updatedAt = new Date();
    return this.enrichApplicant(app);
  }

  public async submitApplication(
    applicationId: string,
    userId: string,
    submittedAt: Date,
    historyEntry: StoredDecisionHistoryRecord,
  ): Promise<StoredTeacherApplicationRecord | null> {
    const app = this.applications.get(applicationId);
    if (!app) return null;
    app.status = "submitted";
    app.submittedAt = submittedAt;
    app.decisionHistory.push(historyEntry);
    app.updatedAt = new Date();
    const user = this.authRepo.users.get(userId);
    if (user) {
      user.teacherStatus = "pending";
      user.updatedAt = new Date();
    }
    return this.enrichApplicant(app);
  }

  public async listApplications(
    query: AdminTeacherApplicationsQuery,
  ): Promise<PaginatedResult<TeacherApplicationDto>> {
    const search = query.search.toLowerCase();
    const all = [...this.applications.values()]
      .map((app) => this.enrichApplicant(app))
      .filter((app) => {
        if (query.status !== "all" && app.status !== query.status) {
          return false;
        }
        if (!search) return true;
        const haystack = [
          app.applicantName ?? "",
          app.applicantEmail ?? "",
          app.headline,
          ...app.expertiseAreas,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(search);
      })
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

    const totalItems = all.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);
    const start = (query.page - 1) * query.limit;
    const items = all.slice(start, start + query.limit).map(toTeacherApplicationDto);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1 && totalPages > 0,
      },
    };
  }

  public async applyAdminDecision(input: {
    applicationId: string;
    userId: string;
    adminId: string;
    nextStatus: TeacherApplicationStatus;
    nextUserTeacherStatus: TeacherCapabilityStatus;
    grantTeacherCapability: boolean;
    reviewNotes: string;
    rejectionReason: string;
    reviewedAt: Date | null;
    historyEntry: StoredDecisionHistoryRecord;
    teacherProfileInput?: {
      displayName: string;
      headline: string;
      bio: string;
      expertiseAreas: string[];
      languages: string[];
      qualificationsSummary: string;
      approvedAt: Date;
    };
  }): Promise<{
    application: StoredTeacherApplicationRecord;
    teacherProfile: StoredTeacherProfileRecord | null;
  } | null> {
    const app = this.applications.get(input.applicationId);
    if (!app) return null;

    app.status = input.nextStatus;
    app.reviewedBy = input.adminId;
    app.reviewedAt = input.reviewedAt;
    app.reviewNotes = input.reviewNotes;
    app.rejectionReason = input.rejectionReason;
    app.decisionHistory.push(input.historyEntry);
    app.updatedAt = new Date();

    const user = this.authRepo.users.get(input.userId);
    if (user) {
      user.teacherStatus = input.nextUserTeacherStatus;
      user.capabilities.teacher = input.grantTeacherCapability;
      user.updatedAt = new Date();
    }

    let profile: StoredTeacherProfileRecord | null = null;
    if (input.grantTeacherCapability && input.teacherProfileInput) {
      const now = new Date();
      const existing = this.profiles.get(input.userId);
      profile = {
        id: existing?.id ?? new mongoose.Types.ObjectId().toString(),
        userId: input.userId,
        displayName: input.teacherProfileInput.displayName,
        headline: input.teacherProfileInput.headline,
        bio: input.teacherProfileInput.bio,
        expertiseAreas: [...input.teacherProfileInput.expertiseAreas],
        languages: [...input.teacherProfileInput.languages],
        qualificationsSummary: input.teacherProfileInput.qualificationsSummary,
        isVerifiedEducator: true,
        approvedAt: input.teacherProfileInput.approvedAt,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      this.profiles.set(input.userId, profile);
    }

    return {
      application: this.enrichApplicant(app),
      teacherProfile: profile ? { ...profile } : null,
    };
  }

  public async findTeacherProfileByUserId(
    userId: string,
  ): Promise<StoredTeacherProfileRecord | null> {
    const profile = this.profiles.get(userId);
    return profile ? { ...profile, expertiseAreas: [...profile.expertiseAreas] } : null;
  }

  public async createAuditLog(input: {
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata?: Record<string, unknown>;
  }): Promise<StoredAuditLogRecord> {
    const record: StoredAuditLogRecord = {
      id: crypto.randomUUID(),
      actorId: input.actorId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      metadata: { ...(input.metadata ?? {}) },
      createdAt: new Date(),
    };
    this.auditLogs.push(record);
    return record;
  }

  public async listAuditLogsForTarget(
    targetType: string,
    targetId: string,
  ): Promise<StoredAuditLogRecord[]> {
    return this.auditLogs.filter(
      (log) => log.targetType === targetType && log.targetId === targetId,
    );
  }
}

export type { ApplicationDecisionHistoryItem, VerificationDocumentType };
