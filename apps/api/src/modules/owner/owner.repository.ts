import {
  isOwnerAdminRole,
  type AdminRole,
  type ContactSubmissionDto,
  type CourseStatus,
  type InstitutionalInquiryDto,
  type OwnerCertificateSummaryDto,
  type OwnerOverviewDto,
  type OwnerUserDetailDto,
  type OwnerUserSummaryDto,
  type PaginatedResult,
  type PlatformCmsContentDto,
  type PlatformCmsStateDto,
  type PlatformSettingsDto,
} from "@skillsphere/shared-types";
import type {
  CreateContactSubmissionInput,
  UpdatePlatformCmsInput,
  UpdatePlatformSettingsInput,
} from "@skillsphere/validation";
import mongoose from "mongoose";
import {
  AiInteractionModel,
  AuditLogModel,
  CertificateModel,
  ContactSubmissionModel,
  CourseModel,
  DEFAULT_PLATFORM_CMS_CONTENT,
  EnrollmentModel,
  InstitutionalInquiryModel,
  PaymentModel,
  PlatformContentModel,
  PlatformSettingsModel,
  SubscriptionModel,
  TeacherApplicationModel,
  UserModel,
} from "../../database/models/index.js";
import { queryAuditLogs } from "../../utils/securityAudit.js";
import { InMemoryAiRepository, type IAiRepository } from "../ai/ai.repository.js";
import {
  InMemoryAuthRepository,
  type IAuthRepository,
  type StoredUserRecord,
} from "../auth/auth.repository.js";
import {
  InMemoryBillingRepository as _InMemBilling,
  type IBillingRepository,
} from "../billing/billing.repository.js";
import { InMemoryCourseRepository, type ICourseRepository } from "../courses/course.repository.js";
import {
  InMemoryLearningRepository,
  type ILearningRepository,
} from "../learning/learning.repository.js";
import {
  InMemoryTeacherRepository,
  type ITeacherRepository,
} from "../teachers/teacher.repository.js";

function cloneCmsContent(
  src: Partial<PlatformCmsContentDto> | PlatformCmsContentDto,
): PlatformCmsContentDto {
  const merged: PlatformCmsContentDto = {
    ...DEFAULT_PLATFORM_CMS_CONTENT,
    ...src,
  };
  return {
    ...merged,
    faqItems: (merged.faqItems ?? []).map((item) => ({ ...item })),
    aboutHighlights: [
      ...(merged.aboutHighlights ?? DEFAULT_PLATFORM_CMS_CONTENT.aboutHighlights ?? []),
    ],
    navbarLinks: (merged.navbarLinks ?? DEFAULT_PLATFORM_CMS_CONTENT.navbarLinks ?? []).map(
      (l) => ({
        ...l,
      }),
    ),
    footerLinks: (merged.footerLinks ?? DEFAULT_PLATFORM_CMS_CONTENT.footerLinks ?? []).map(
      (l) => ({
        ...l,
      }),
    ),
  };
}

const DEFAULT_SETTINGS_BASE: Omit<PlatformSettingsDto, "updatedAt"> = {
  siteName: "SkillSphere",
  tagline: "Learn • Practice • Grow",
  supportEmail: "support@skillsphere.example",
  supportPhone: "",
  supportAddress: "",
  copyrightEntity: "SkillSphere",
  logoUrl: null,
  maintenanceMode: false,
  maintenanceMessage:
    "Scheduled platform maintenance is underway. Learners and teachers will regain access shortly.",
  allowRegistration: true,
  allowTeacherApplications: true,
  freeDailyAiLimit: 10,
  proDailyAiLimit: 60,
};

function normalizeSettingsDto(
  src: Omit<Partial<PlatformSettingsDto>, "updatedAt"> & { updatedAt?: Date | string },
): PlatformSettingsDto {
  return {
    ...DEFAULT_SETTINGS_BASE,
    ...src,
    supportPhone: src.supportPhone ?? "",
    supportAddress: src.supportAddress ?? "",
    copyrightEntity: src.copyrightEntity ?? src.siteName ?? "SkillSphere",
    logoUrl: src.logoUrl ?? null,
    updatedAt:
      typeof src.updatedAt === "string"
        ? src.updatedAt
        : src.updatedAt
          ? src.updatedAt.toISOString()
          : new Date().toISOString(),
  };
}

export class OwnerRepository {
  private inMemorySettings: PlatformSettingsDto = {
    ...DEFAULT_SETTINGS_BASE,
    updatedAt: new Date().toISOString(),
  };

  private inMemoryCms: PlatformCmsStateDto = {
    draft: cloneCmsContent(DEFAULT_PLATFORM_CMS_CONTENT),
    published: cloneCmsContent(DEFAULT_PLATFORM_CMS_CONTENT),
    publishedAt: null,
    updatedAt: new Date().toISOString(),
  };

  private readonly inMemoryContacts = new Map<string, ContactSubmissionDto>();

  constructor(
    private readonly authRepo: IAuthRepository,
    private readonly courseRepo: ICourseRepository,
    private readonly learningRepo: ILearningRepository,
    private readonly billingRepo: IBillingRepository,
    private readonly teacherRepo: ITeacherRepository,
    private readonly aiRepo: IAiRepository,
  ) {}

  private isMongoReady(): boolean {
    return mongoose.connection.readyState === 1;
  }

  public async getSettings(): Promise<PlatformSettingsDto> {
    if (!this.isMongoReady()) {
      return { ...this.inMemorySettings };
    }
    const doc = await PlatformSettingsModel.findOne({ key: "default" }).lean();
    if (!doc) {
      const created = await PlatformSettingsModel.create({ key: "default" });
      return normalizeSettingsDto(created.toObject());
    }
    return normalizeSettingsDto(doc);
  }

  public async updateSettings(input: UpdatePlatformSettingsInput): Promise<PlatformSettingsDto> {
    if (!this.isMongoReady()) {
      this.inMemorySettings = normalizeSettingsDto({
        ...this.inMemorySettings,
        ...input,
        updatedAt: new Date().toISOString(),
      });
      return { ...this.inMemorySettings };
    }
    const doc = await PlatformSettingsModel.findOneAndUpdate(
      { key: "default" },
      { $set: input, $setOnInsert: { key: "default" } },
      { new: true, upsert: true, runValidators: true },
    ).lean();
    return normalizeSettingsDto(doc);
  }

  public async getCmsState(): Promise<PlatformCmsStateDto> {
    if (!this.isMongoReady()) {
      return {
        draft: cloneCmsContent(this.inMemoryCms.draft),
        published: cloneCmsContent(this.inMemoryCms.published),
        publishedAt: this.inMemoryCms.publishedAt,
        updatedAt: this.inMemoryCms.updatedAt,
      };
    }
    const existing = await PlatformContentModel.findOne({ key: "default" }).lean();
    const doc = existing ?? (await PlatformContentModel.create({ key: "default" })).toObject();
    return {
      draft: cloneCmsContent(doc.draft),
      published: cloneCmsContent(doc.published),
      publishedAt: doc.publishedAt ? doc.publishedAt.toISOString() : null,
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  public async updateCmsDraft(input: UpdatePlatformCmsInput): Promise<PlatformCmsStateDto> {
    const mergedDraft = cloneCmsContent({
      ...(await this.getCmsState()).draft,
      ...input,
    });
    if (!this.isMongoReady()) {
      this.inMemoryCms = {
        ...this.inMemoryCms,
        draft: mergedDraft,
        updatedAt: new Date().toISOString(),
      };
      return this.getCmsState();
    }
    await PlatformContentModel.findOneAndUpdate(
      { key: "default" },
      {
        $set: { draft: mergedDraft },
        $setOnInsert: {
          key: "default",
          published: cloneCmsContent(DEFAULT_PLATFORM_CMS_CONTENT),
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
    return this.getCmsState();
  }

  public async publishCms(): Promise<PlatformCmsStateDto> {
    const current = await this.getCmsState();
    const now = new Date();
    if (!this.isMongoReady()) {
      this.inMemoryCms = {
        draft: cloneCmsContent(current.draft),
        published: cloneCmsContent(current.draft),
        publishedAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      return this.getCmsState();
    }
    await PlatformContentModel.findOneAndUpdate(
      { key: "default" },
      { $set: { published: current.draft, publishedAt: now } },
      { upsert: true, new: true },
    );
    return this.getCmsState();
  }

  public async createContactSubmission(
    input: CreateContactSubmissionInput,
  ): Promise<ContactSubmissionDto> {
    if (!this.isMongoReady()) {
      const now = new Date().toISOString();
      const record: ContactSubmissionDto = {
        id: new mongoose.Types.ObjectId().toString(),
        fullName: input.fullName,
        email: input.email,
        category: input.category,
        subject: input.subject ?? `${input.category.toUpperCase()} Support Inquiry`,
        message: input.message,
        status: "open",
        resolutionNotes: "",
        resolvedBy: null,
        createdAt: now,
        updatedAt: now,
      };
      this.inMemoryContacts.set(record.id, record);
      return { ...record };
    }
    const created = await ContactSubmissionModel.create({
      fullName: input.fullName,
      email: input.email,
      category: input.category,
      subject: input.subject ?? `${input.category.toUpperCase()} Support Inquiry`,
      message: input.message,
      status: "open",
    });
    return {
      id: created._id.toString(),
      fullName: created.fullName,
      email: created.email,
      category: created.category,
      subject: created.subject,
      message: created.message,
      status: created.status,
      resolutionNotes: created.resolutionNotes,
      resolvedBy: created.resolvedBy ? created.resolvedBy.toString() : null,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  }

  public async listContactSubmissions(): Promise<ContactSubmissionDto[]> {
    if (!this.isMongoReady()) {
      return [...this.inMemoryContacts.values()].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
    }
    const docs = await ContactSubmissionModel.find({}).sort({ createdAt: -1 }).limit(100).lean();
    return docs.map((doc) => ({
      id: doc._id.toString(),
      fullName: doc.fullName,
      email: doc.email,
      category: doc.category,
      subject: doc.subject,
      message: doc.message,
      status: doc.status,
      resolutionNotes: doc.resolutionNotes,
      resolvedBy: doc.resolvedBy ? doc.resolvedBy.toString() : null,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    }));
  }

  public async updateContactSubmission(
    id: string,
    status: "open" | "in_progress" | "resolved",
    resolutionNotes: string,
    actorId: string,
  ): Promise<ContactSubmissionDto | null> {
    if (!this.isMongoReady()) {
      const existing = this.inMemoryContacts.get(id);
      if (!existing) return null;
      existing.status = status;
      existing.resolutionNotes = resolutionNotes;
      existing.resolvedBy = status === "resolved" ? actorId : null;
      existing.updatedAt = new Date().toISOString();
      return { ...existing };
    }
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const updated = await ContactSubmissionModel.findByIdAndUpdate(
      id,
      {
        $set: {
          status,
          resolutionNotes,
          resolvedBy:
            status === "resolved" && mongoose.Types.ObjectId.isValid(actorId)
              ? new mongoose.Types.ObjectId(actorId)
              : null,
        },
      },
      { new: true },
    ).lean();
    if (!updated) return null;
    return {
      id: updated._id.toString(),
      fullName: updated.fullName,
      email: updated.email,
      category: updated.category,
      subject: updated.subject,
      message: updated.message,
      status: updated.status,
      resolutionNotes: updated.resolutionNotes,
      resolvedBy: updated.resolvedBy ? updated.resolvedBy.toString() : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  public async listInstitutionalInquiries(): Promise<InstitutionalInquiryDto[]> {
    return this.billingRepo.listAllInstitutionalInquiries();
  }

  public async updateInstitutionalInquiryStatus(
    id: string,
    status: "new" | "contacted" | "closed",
    adminNotes?: string,
  ): Promise<InstitutionalInquiryDto | null> {
    return this.billingRepo.updateInstitutionalInquiryStatus(id, status, adminNotes);
  }

  public async updateUserEnrollmentStatus(
    userId: string,
    enrollmentId: string,
    status: "active" | "revoked",
  ): Promise<boolean> {
    if (!this.isMongoReady()) {
      if (this.learningRepo instanceof InMemoryLearningRepository) {
        for (const enrollment of this.learningRepo.enrollments.values()) {
          if (enrollment.id === enrollmentId && enrollment.userId === userId) {
            enrollment.status =
              status === "revoked"
                ? "revoked"
                : enrollment.progressPercent >= 100
                  ? "completed"
                  : "active";
            return true;
          }
        }
      }
      return false;
    }
    if (
      !mongoose.Types.ObjectId.isValid(enrollmentId) ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return false;
    }
    const existing = await EnrollmentModel.findOne({ _id: enrollmentId, userId }).lean();
    if (!existing) return false;
    const nextStatus =
      status === "revoked" ? "revoked" : existing.progressPercent >= 100 ? "completed" : "active";
    await EnrollmentModel.updateOne(
      { _id: enrollmentId, userId },
      { $set: { status: nextStatus } },
    );
    return true;
  }

  public async listBroadcastRecipientIds(
    target: "all" | "students" | "teachers" | "user",
    userId?: string,
  ): Promise<string[]> {
    if (target === "user") {
      if (!userId) return [];
      const direct = await this.authRepo.findUserById(userId);
      if (direct && direct.status === "active") return [direct.id];
      if (userId.includes("@")) {
        const byEmail = await this.authRepo.findUserByEmail(userId);
        if (byEmail && byEmail.status === "active") return [byEmail.id];
      }
      return [];
    }
    if (!this.isMongoReady()) {
      if (!(this.authRepo instanceof InMemoryAuthRepository)) return [];
      const ids: string[] = [];
      for (const u of this.authRepo.users.values()) {
        if (u.status !== "active") continue;
        if (target === "teachers" && !u.capabilities.teacher) continue;
        if (target === "students" && (u.capabilities.teacher || u.adminRole !== "none")) continue;
        ids.push(u.id);
      }
      return ids;
    }
    const filter: Record<string, unknown> = { status: "active" };
    if (target === "teachers") {
      filter["capabilities.teacher"] = true;
    } else if (target === "students") {
      filter["capabilities.teacher"] = false;
      filter.adminRole = "none";
    }
    const docs = await UserModel.find(filter).select("_id").limit(2000).lean();
    return docs.map((d) => d._id.toString());
  }

  public async findCourseEnrollmentsCount(courseId: string): Promise<number> {
    if (!this.isMongoReady()) {
      if (this.learningRepo instanceof InMemoryLearningRepository) {
        let count = 0;
        for (const e of this.learningRepo.enrollments.values()) {
          if (e.courseId === courseId && e.status !== "revoked") count += 1;
        }
        return count;
      }
      return 0;
    }
    return EnrollmentModel.countDocuments({ courseId, status: { $ne: "revoked" } });
  }

  public async deleteCourseById(courseId: string): Promise<boolean> {
    if (!this.isMongoReady()) {
      if (this.courseRepo instanceof InMemoryCourseRepository) {
        return this.courseRepo.courses.delete(courseId);
      }
      return false;
    }
    if (!mongoose.Types.ObjectId.isValid(courseId)) return false;
    const res = await CourseModel.deleteOne({ _id: courseId });
    return res.deletedCount > 0;
  }

  public async countActiveOwners(): Promise<number> {
    if (!this.isMongoReady()) {
      if (this.authRepo instanceof InMemoryAuthRepository) {
        let count = 0;
        for (const u of this.authRepo.users.values()) {
          if (u.status === "active" && isOwnerAdminRole(u.adminRole)) count += 1;
        }
        return count;
      }
      return 1;
    }
    return UserModel.countDocuments({
      status: "active",
      adminRole: { $in: ["owner", "super_admin"] },
    });
  }

  public async updateUserStatus(
    userId: string,
    status: "active" | "suspended",
  ): Promise<StoredUserRecord | null> {
    if (!this.isMongoReady()) {
      if (this.authRepo instanceof InMemoryAuthRepository) {
        const user = this.authRepo.users.get(userId);
        if (!user) return null;
        user.status = status;
        user.updatedAt = new Date();
        return { ...user, capabilities: { ...user.capabilities } };
      }
      return null;
    }
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    await UserModel.updateOne({ _id: userId }, { $set: { status } });
    return this.authRepo.findUserById(userId);
  }

  public async updateUserRole(
    userId: string,
    adminRole: AdminRole,
    teacherApproved?: boolean,
  ): Promise<StoredUserRecord | null> {
    if (!this.isMongoReady()) {
      if (this.authRepo instanceof InMemoryAuthRepository) {
        const user = this.authRepo.users.get(userId);
        if (!user) return null;
        user.adminRole = adminRole;
        if (teacherApproved !== undefined) {
          user.capabilities.teacher = teacherApproved;
          user.teacherStatus = teacherApproved ? "approved" : "none";
        }
        user.updatedAt = new Date();
        return { ...user, capabilities: { ...user.capabilities } };
      }
      return null;
    }
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const update: Record<string, unknown> = { adminRole };
    if (teacherApproved !== undefined) {
      update["capabilities.teacher"] = teacherApproved;
      update.teacherStatus = teacherApproved ? "approved" : "none";
    }
    await UserModel.updateOne({ _id: userId }, { $set: update });
    return this.authRepo.findUserById(userId);
  }

  public async listUsers(query: {
    q: string;
    role: "all" | "student" | "teacher" | "admin" | "owner";
    status: "all" | "active" | "suspended";
    page: number;
    limit: number;
  }): Promise<PaginatedResult<OwnerUserSummaryDto>> {
    const qLower = query.q.trim().toLowerCase();

    let total = 0;
    let pageUsers: StoredUserRecord[] = [];
    if (!this.isMongoReady()) {
      const allUsers =
        this.authRepo instanceof InMemoryAuthRepository ? [...this.authRepo.users.values()] : [];
      const filtered = allUsers.filter((u) => {
        if (query.status !== "all" && u.status !== query.status) return false;
        if (query.role === "teacher" && !u.capabilities.teacher) return false;
        if (query.role === "admin" && u.adminRole !== "admin") return false;
        if (query.role === "owner" && !isOwnerAdminRole(u.adminRole)) return false;
        if (query.role === "student" && (u.adminRole !== "none" || u.capabilities.teacher)) {
          return false;
        }
        if (
          qLower &&
          !u.fullName.toLowerCase().includes(qLower) &&
          !u.email.toLowerCase().includes(qLower)
        ) {
          return false;
        }
        return true;
      });
      filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      total = filtered.length;
      const start = (query.page - 1) * query.limit;
      pageUsers = filtered.slice(start, start + query.limit);
    } else {
      const filter: Record<string, unknown> = {};
      if (query.status !== "all") filter.status = query.status;
      if (query.role === "teacher") filter["capabilities.teacher"] = true;
      else if (query.role === "admin") filter.adminRole = "admin";
      else if (query.role === "owner") filter.adminRole = { $in: ["owner", "super_admin"] };
      else if (query.role === "student") {
        filter.adminRole = "none";
        filter["capabilities.teacher"] = false;
      }
      if (qLower) {
        const regex = new RegExp(qLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        filter.$or = [{ fullName: regex }, { email: regex }];
      }
      const [docs, totalCount] = await Promise.all([
        UserModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit)
          .lean(),
        UserModel.countDocuments(filter),
      ]);
      total = totalCount;
      pageUsers = docs.map((doc) => ({
        id: doc._id.toString(),
        fullName: doc.fullName,
        email: doc.email,
        passwordHash: "",
        capabilities: { ...doc.capabilities },
        teacherStatus: doc.teacherStatus,
        adminRole: doc.adminRole,
        subscriptionTier: doc.subscriptionTier ?? "free",
        isEmailVerified: doc.isEmailVerified,
        emailVerifiedAt: doc.emailVerifiedAt,
        status: doc.status,
        failedLoginAttempts: 0,
        lockedUntil: null,
        headline: doc.headline,
        bio: doc.bio,
        timezone: doc.timezone,
        preferredLanguage: doc.preferredLanguage,
        avatarUrl: doc.avatarUrl,
        mfaEnabled: Boolean(doc.mfaEnabled),
        lastLoginAt: doc.lastLoginAt,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      }));
    }

    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    const items = await Promise.all(
      pageUsers.map(async (u) => {
        const [enrollments, certificates] = await Promise.all([
          this.learningRepo.listUserEnrollments(u.id),
          this.learningRepo.listUserCertificates(u.id),
        ]);
        return {
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          capabilities: { ...u.capabilities },
          teacherStatus: u.teacherStatus,
          adminRole: u.adminRole,
          subscriptionTier: u.subscriptionTier ?? "free",
          status: u.status,
          isEmailVerified: u.isEmailVerified,
          mfaEnabled: Boolean(u.mfaEnabled),
          enrollmentsCount: enrollments.length,
          completedCoursesCount: enrollments.filter((e) => e.status === "completed").length,
          certificatesCount: certificates.length,
          lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
          createdAt: u.createdAt.toISOString(),
        };
      }),
    );

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems: total,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1,
      },
    };
  }

  public async getUserDetail(userId: string): Promise<OwnerUserDetailDto | null> {
    const user = await this.authRepo.findUserById(userId);
    if (!user) return null;

    const [enrollments, certificates, auditRes, activeSessions] = await Promise.all([
      this.learningRepo.listUserEnrollments(user.id),
      this.learningRepo.listUserCertificates(user.id),
      queryAuditLogs({ actorOrTargetUserId: user.id, page: 1, limit: 25 }),
      this.authRepo.listActiveSessionsForUser(user.id),
    ]);

    return {
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        capabilities: { ...user.capabilities },
        teacherStatus: user.teacherStatus,
        adminRole: user.adminRole,
        subscriptionTier: user.subscriptionTier ?? "free",
        status: user.status,
        isEmailVerified: user.isEmailVerified,
        mfaEnabled: Boolean(user.mfaEnabled),
        enrollmentsCount: enrollments.length,
        completedCoursesCount: enrollments.filter((e) => e.status === "completed").length,
        certificatesCount: certificates.length,
        lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
        createdAt: user.createdAt.toISOString(),
      },
      enrollments: enrollments.map((e) => ({
        id: e.id,
        courseId: e.courseId,
        courseTitle: e.courseTitle ?? e.courseId,
        courseSlug: e.courseSlug ?? null,
        progressPercent: e.progressPercent,
        completedLessonsCount: e.completedLessonsCount,
        totalLessonsSnapshot: e.totalLessonsSnapshot,
        status: e.status,
        enrolledAt: e.enrolledAt.toISOString(),
        completedAt: e.completedAt ? e.completedAt.toISOString() : null,
        certificateNumber: e.certificateNumber ?? null,
      })),
      certificates: certificates.map((c) => ({
        id: c.id,
        certificateNumber: c.certificateNumber,
        courseId: c.courseId,
        courseTitleSnapshot: c.courseTitleSnapshot,
        isValid: c.isValid,
        revokedAt: c.revokedAt ? c.revokedAt.toISOString() : null,
        revocationReason: c.revocationReason ?? null,
        issuedAt: c.issuedAt.toISOString(),
      })),
      sessions: activeSessions.map((s) => ({
        id: s.id,
        userAgent: s.userAgent,
        ipAddress: s.ipAddress,
        createdAt: s.createdAt.toISOString(),
        lastUsedAt: s.lastUsedAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
        isCurrent: false,
      })),
      recentAuditActivity: auditRes.items,
    };
  }

  public async listCertificates(q?: string): Promise<OwnerCertificateSummaryDto[]> {
    const filtered = await this.learningRepo.listAllCertificatesAdmin({
      ...(q?.trim() ? { q: q.trim() } : {}),
      limit: 100,
    });

    if (this.isMongoReady()) {
      const certNums = filtered.map((c) => c.certificateNumber);
      const docs = await CertificateModel.find({ certificateNumber: { $in: certNums } }).lean();
      const extraMap = new Map(docs.map((d) => [d.certificateNumber, d]));
      return filtered.map((c) => {
        const extra = extraMap.get(c.certificateNumber);
        return {
          id: c.id,
          certificateNumber: c.certificateNumber,
          userId: c.userId,
          learnerNameSnapshot: c.learnerNameSnapshot,
          courseId: c.courseId,
          courseTitleSnapshot: c.courseTitleSnapshot,
          instructorNameSnapshot: c.instructorNameSnapshot,
          isValid: c.isValid,
          revokedAt: extra?.revokedAt ? extra.revokedAt.toISOString() : null,
          revocationReason: extra?.revocationReason ?? null,
          issuedAt: c.issuedAt.toISOString(),
        };
      });
    }

    return filtered.map((c) => ({
      id: c.id,
      certificateNumber: c.certificateNumber,
      userId: c.userId,
      learnerNameSnapshot: c.learnerNameSnapshot,
      courseId: c.courseId,
      courseTitleSnapshot: c.courseTitleSnapshot,
      instructorNameSnapshot: c.instructorNameSnapshot,
      isValid: c.isValid,
      revokedAt: null,
      revocationReason: null,
      issuedAt: c.issuedAt.toISOString(),
    }));
  }

  public async getOverview(): Promise<OwnerOverviewDto> {
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const auditLogs = await queryAuditLogs({ page: 1, limit: 15 });

    if (!this.isMongoReady()) {
      const users =
        this.authRepo instanceof InMemoryAuthRepository ? [...this.authRepo.users.values()] : [];
      const courses =
        this.courseRepo instanceof InMemoryCourseRepository
          ? [...this.courseRepo.courses.values()]
          : [];
      const enrollments =
        this.learningRepo instanceof InMemoryLearningRepository
          ? [...this.learningRepo.enrollments.values()]
          : [];
      const certs = await this.learningRepo.listAllCertificatesAdmin({ limit: 500 });
      const payments = await this.billingRepo.listAllPayments();
      const apps =
        this.teacherRepo instanceof InMemoryTeacherRepository
          ? [...this.teacherRepo.applications.values()]
          : [];
      const aiInteractions =
        this.aiRepo instanceof InMemoryAiRepository ? this.aiRepo.interactions : [];
      const inquiries = await this.listInstitutionalInquiries();
      const contacts = await this.listContactSubmissions();

      const succeededRevenueByCurrency: Record<string, number> = {};
      const liveSucceededRevenueByCurrency: Record<string, number> = {};
      const pendingRevenueByCurrency: Record<string, number> = {};
      const refundedRevenueByCurrency: Record<string, number> = {};
      let sandboxPaymentsCount = 0;

      for (const p of payments) {
        if (p.provider === "sandbox") sandboxPaymentsCount += 1;
        if (p.status === "paid") {
          succeededRevenueByCurrency[p.currency] =
            (succeededRevenueByCurrency[p.currency] ?? 0) + p.grossAmount;
          if (p.provider !== "sandbox") {
            liveSucceededRevenueByCurrency[p.currency] =
              (liveSucceededRevenueByCurrency[p.currency] ?? 0) + p.grossAmount;
          }
        } else if (p.status === "pending") {
          pendingRevenueByCurrency[p.currency] =
            (pendingRevenueByCurrency[p.currency] ?? 0) + p.grossAmount;
        } else if (p.status === "refunded") {
          refundedRevenueByCurrency[p.currency] =
            (refundedRevenueByCurrency[p.currency] ?? 0) + p.grossAmount;
        }
      }

      const activeEnrollments = enrollments.filter((e) => e.status !== "revoked");
      const avgCompletion =
        activeEnrollments.length > 0
          ? Math.round(
              activeEnrollments.reduce((sum, e) => sum + e.progressPercent, 0) /
                activeEnrollments.length,
            )
          : 0;

      const userMap = new Map(users.map((u) => [u.id, u]));
      const courseMap = new Map(courses.map((c) => [c.id, c]));

      const recentRegistrations = [...users]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 6)
        .map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          roleLabel: isOwnerAdminRole(u.adminRole)
            ? "Owner"
            : u.adminRole === "admin"
              ? "Admin"
              : u.capabilities.teacher
                ? "Teacher"
                : "Student",
          createdAt: u.createdAt.toISOString(),
        }));

      const recentEnrollments = [...enrollments]
        .sort((a, b) => b.enrolledAt.getTime() - a.enrolledAt.getTime())
        .slice(0, 6)
        .map((e) => {
          const u = userMap.get(e.userId);
          const c = courseMap.get(e.courseId);
          return {
            id: e.id,
            userName: u?.fullName ?? "Learner",
            userEmail: u?.email ?? e.userId,
            courseTitle: c?.title ?? e.courseTitle ?? e.courseId,
            status: e.status,
            enrolledAt: e.enrolledAt.toISOString(),
          };
        });

      return {
        users: {
          total: users.length,
          students: users.filter((u) => !u.capabilities.teacher && u.adminRole === "none").length,
          teachers: users.filter((u) => u.capabilities.teacher).length,
          pendingTeacherApps: apps.filter(
            (a) => a.status === "submitted" || a.status === "under_review",
          ).length,
          suspended: users.filter((u) => u.status === "suspended").length,
          admins: users.filter((u) => u.adminRole === "admin").length,
          owners: users.filter((u) => isOwnerAdminRole(u.adminRole)).length,
          activeAccounts: users.filter((u) => u.status === "active").length,
          activeLast30Days: users.filter((u) => u.lastLoginAt && u.lastLoginAt >= thirtyDaysAgo)
            .length,
        },
        courses: {
          total: courses.length,
          published: courses.filter((c) => c.status === "published").length,
          draft: courses.filter((c) => c.status === "draft").length,
          pendingReview: courses.filter((c) => c.status === "pending_review").length,
          archived: courses.filter((c) => c.status === ("archived" as CourseStatus)).length,
        },
        learning: {
          totalEnrollments: activeEnrollments.length,
          activeLearners: new Set(activeEnrollments.map((e) => e.userId)).size,
          completedEnrollments: activeEnrollments.filter((e) => e.status === "completed").length,
          averageCompletionPercent: avgCompletion,
          totalCertificates: certs.length,
          validCertificates: certs.filter((c) => c.isValid).length,
          revokedCertificates: certs.filter((c) => !c.isValid).length,
        },
        billing: {
          proSubscriptions: users.filter((u) => u.subscriptionTier === "pro").length,
          freeSubscriptions: users.filter((u) => u.subscriptionTier !== "pro").length,
          succeededRevenueByCurrency,
          liveSucceededRevenueByCurrency,
          pendingRevenueByCurrency,
          refundedRevenueByCurrency,
          sandboxPaymentsCount,
        },
        ai: {
          totalEvents: aiInteractions.length,
          activeUsers: new Set(aiInteractions.map((i) => i.userId)).size,
          estimatedCostUsd: Number(
            aiInteractions.reduce((sum, i) => sum + i.estimatedCostUsd, 0).toFixed(4),
          ),
        },
        support: {
          openContactSubmissions: contacts.filter((c) => c.status !== "resolved").length,
          newInstitutionalInquiries: inquiries.filter((i) => i.status === "new").length,
        },
        activity: {
          recentRegistrations,
          recentEnrollments,
        },
        security: {
          failedLogins24h: auditLogs.items.filter(
            (l) =>
              (l.action === "auth.login_failed" || l.action === "auth.mfa_failed") &&
              new Date(l.createdAt) >= dayAgo,
          ).length,
          unauthorizedAttempts24h: auditLogs.items.filter(
            (l) => l.action.startsWith("security.unauthorized_") && new Date(l.createdAt) >= dayAgo,
          ).length,
          recentAuditLogs: auditLogs.items,
        },
      };
    }

    const [
      totalUsers,
      studentUsers,
      teacherUsers,
      pendingTeacherApps,
      suspendedUsers,
      adminUsers,
      ownerUsers,
      activeAccountsCount,
      activeLast30DaysCount,
      recentUserDocs,
      totalCourses,
      publishedCourses,
      draftCourses,
      pendingReviewCourses,
      archivedCourses,
      enrollmentStats,
      distinctLearners,
      recentEnrollmentDocs,
      totalCertificates,
      validCertificates,
      revokedCertificates,
      proSubs,
      paymentAgg,
      aiDocsCount,
      aiDistinctUsers,
      aiCostAgg,
      openContacts,
      newInquiries,
      failedLogins24h,
      unauthorized24h,
    ] = await Promise.all([
      UserModel.countDocuments({}),
      UserModel.countDocuments({ adminRole: "none", "capabilities.teacher": false }),
      UserModel.countDocuments({ "capabilities.teacher": true }),
      TeacherApplicationModel.countDocuments({ status: { $in: ["submitted", "under_review"] } }),
      UserModel.countDocuments({ status: "suspended" }),
      UserModel.countDocuments({ adminRole: "admin" }),
      UserModel.countDocuments({ adminRole: { $in: ["owner", "super_admin"] } }),
      UserModel.countDocuments({ status: "active" }),
      UserModel.countDocuments({ lastLoginAt: { $gte: thirtyDaysAgo } }),
      UserModel.find({})
        .sort({ createdAt: -1 })
        .limit(6)
        .select("fullName email capabilities adminRole createdAt")
        .lean(),
      CourseModel.countDocuments({}),
      CourseModel.countDocuments({ status: "published" }),
      CourseModel.countDocuments({ status: "draft" }),
      CourseModel.countDocuments({ status: "pending_review" }),
      CourseModel.countDocuments({ status: "archived" }),
      EnrollmentModel.aggregate<{
        _id: null;
        total: number;
        completed: number;
        avgProgress: number;
      }>([
        { $match: { status: { $ne: "revoked" } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
            avgProgress: { $avg: "$progressPercent" },
          },
        },
      ]),
      EnrollmentModel.distinct("userId", { status: { $ne: "revoked" } }),
      EnrollmentModel.find({})
        .sort({ enrolledAt: -1 })
        .limit(6)
        .populate<{ userId: { fullName?: string; email?: string } | null }>(
          "userId",
          "fullName email",
        )
        .populate<{ courseId: { title?: string } | null }>("courseId", "title")
        .lean(),
      CertificateModel.countDocuments({}),
      CertificateModel.countDocuments({ isValid: true }),
      CertificateModel.countDocuments({ isValid: false }),
      SubscriptionModel.countDocuments({ status: "active" }),
      PaymentModel.aggregate<{
        _id: { currency: string; status: string; isSandbox: boolean };
        totalAmount: number;
        count: number;
      }>([
        {
          $group: {
            _id: {
              currency: "$currency",
              status: "$status",
              isSandbox: { $eq: ["$provider", "sandbox"] },
            },
            totalAmount: { $sum: "$grossAmount" },
            count: { $sum: 1 },
          },
        },
      ]),
      AiInteractionModel.countDocuments({}),
      AiInteractionModel.distinct("userId"),
      AiInteractionModel.aggregate<{ _id: null; totalCost: number }>([
        { $group: { _id: null, totalCost: { $sum: "$estimatedCostUsd" } } },
      ]),
      ContactSubmissionModel.countDocuments({ status: { $ne: "resolved" } }),
      InstitutionalInquiryModel.countDocuments({ status: "new" }),
      AuditLogModel.countDocuments({
        action: { $in: ["auth.login_failed", "auth.mfa_failed"] },
        createdAt: { $gte: dayAgo },
      }),
      AuditLogModel.countDocuments({
        action: { $regex: /^security\.unauthorized_/ },
        createdAt: { $gte: dayAgo },
      }),
    ]);

    const succeededRevenueByCurrency: Record<string, number> = {};
    const liveSucceededRevenueByCurrency: Record<string, number> = {};
    const pendingRevenueByCurrency: Record<string, number> = {};
    const refundedRevenueByCurrency: Record<string, number> = {};
    let sandboxPaymentsCount = 0;

    for (const row of paymentAgg) {
      const { currency, status, isSandbox } = row._id;
      if (isSandbox) sandboxPaymentsCount += row.count;
      if (status === "paid") {
        succeededRevenueByCurrency[currency] =
          (succeededRevenueByCurrency[currency] ?? 0) + row.totalAmount;
        if (!isSandbox) {
          liveSucceededRevenueByCurrency[currency] =
            (liveSucceededRevenueByCurrency[currency] ?? 0) + row.totalAmount;
        }
      } else if (status === "pending") {
        pendingRevenueByCurrency[currency] =
          (pendingRevenueByCurrency[currency] ?? 0) + row.totalAmount;
      } else if (status === "refunded") {
        refundedRevenueByCurrency[currency] =
          (refundedRevenueByCurrency[currency] ?? 0) + row.totalAmount;
      }
    }

    const statsRow = enrollmentStats[0];
    return {
      users: {
        total: totalUsers,
        students: studentUsers,
        teachers: teacherUsers,
        pendingTeacherApps,
        suspended: suspendedUsers,
        admins: adminUsers,
        owners: ownerUsers,
        activeAccounts: activeAccountsCount,
        activeLast30Days: activeLast30DaysCount,
      },
      courses: {
        total: totalCourses,
        published: publishedCourses,
        draft: draftCourses,
        pendingReview: pendingReviewCourses,
        archived: archivedCourses,
      },
      learning: {
        totalEnrollments: statsRow?.total ?? 0,
        activeLearners: distinctLearners.length,
        completedEnrollments: statsRow?.completed ?? 0,
        averageCompletionPercent: Math.round(statsRow?.avgProgress ?? 0),
        totalCertificates,
        validCertificates,
        revokedCertificates,
      },
      billing: {
        proSubscriptions: proSubs,
        freeSubscriptions: Math.max(0, totalUsers - proSubs),
        succeededRevenueByCurrency,
        liveSucceededRevenueByCurrency,
        pendingRevenueByCurrency,
        refundedRevenueByCurrency,
        sandboxPaymentsCount,
      },
      ai: {
        totalEvents: aiDocsCount,
        activeUsers: aiDistinctUsers.length,
        estimatedCostUsd: Number((aiCostAgg[0]?.totalCost ?? 0).toFixed(4)),
      },
      support: {
        openContactSubmissions: openContacts,
        newInstitutionalInquiries: newInquiries,
      },
      activity: {
        recentRegistrations: recentUserDocs.map((u) => ({
          id: u._id.toString(),
          fullName: u.fullName,
          email: u.email,
          roleLabel: isOwnerAdminRole(u.adminRole)
            ? "Owner"
            : u.adminRole === "admin"
              ? "Admin"
              : u.capabilities.teacher
                ? "Teacher"
                : "Student",
          createdAt: u.createdAt.toISOString(),
        })),
        recentEnrollments: recentEnrollmentDocs.map((e) => ({
          id: e._id.toString(),
          userName: e.userId?.fullName ?? "Learner",
          userEmail: e.userId?.email ?? "",
          courseTitle: e.courseId?.title ?? "Course",
          status: e.status,
          enrolledAt: e.enrolledAt.toISOString(),
        })),
      },
      security: {
        failedLogins24h,
        unauthorizedAttempts24h: unauthorized24h,
        recentAuditLogs: auditLogs.items,
      },
    };
  }
}
