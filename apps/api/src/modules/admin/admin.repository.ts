import fs from "node:fs";
import path from "node:path";
import {
  ALL_ADMIN_PERMISSIONS,
  isPaymentSettledStatus,
  normalizeAdminRole,
  resolveAdminPermissions,
  type AdminAiOverviewDto,
  type AdminCertificateSummaryDto,
  type AdminOverviewChartSeriesDto,
  type AdminOverviewDto,
  type AdminPermission,
  type AdminRole,
  type AdminSystemHealthDto,
  type AdminTeacherDirectoryItemDto,
  type AdminUserDetailDto,
  type AdminUserSummaryDto,
  type ContactSubmissionDto,
  type CouponDto,
  type CourseStatus,
  type FeatureFlagDto,
  type FeatureFlagKey,
  type FeatureFlagSettingDto,
  type InstitutionalInquiryDto,
  type MarketingCampaignDto,
  type PaginatedResult,
  type PlatformCmsContentDto,
  type PlatformCmsStateDto,
  type PlatformSettingsDto,
  type PublicPlatformStatsDto,
} from "@skillsphere/shared-types";
import type {
  CreateContactSubmissionInput,
  CreateCouponInput,
  CreateMarketingCampaignInput,
  UpdateCouponInput,
  UpdateFeatureFlagInput,
  UpdateMarketingCampaignInput,
  UpdatePlatformCmsInput,
  UpdatePlatformSettingsInput,
} from "@skillsphere/validation";
import mongoose from "mongoose";
import {
  AiInteractionModel,
  AuditLogModel,
  CertificateModel,
  ContactSubmissionModel,
  CouponModel,
  CourseModel,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_PLATFORM_CMS_CONTENT,
  EnrollmentModel,
  FeatureFlagModel,
  InstitutionalInquiryModel,
  MarketingCampaignModel,
  PaymentModel,
  PayoutModel,
  PlatformContentModel,
  PlatformSettingsModel,
  SessionModel,
  SubscriptionModel,
  TeacherApplicationModel,
  TeacherProfileModel,
  UserModel,
} from "../../database/models/index.js";
import { queryAuditLogs } from "../../utils/securityAudit.js";
import { InMemoryAiRepository, type IAiRepository } from "../ai/ai.repository.js";
import {
  InMemoryAuthRepository,
  type IAuthRepository,
  type StoredUserRecord,
} from "../auth/auth.repository.js";
import type { IBillingRepository } from "../billing/billing.repository.js";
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
      (l) => ({ ...l }),
    ),
    footerLinks: (merged.footerLinks ?? DEFAULT_PLATFORM_CMS_CONTENT.footerLinks ?? []).map(
      (l) => ({ ...l }),
    ),
    staticPages: {
      privacyPolicy:
        merged.staticPages?.privacyPolicy ??
        DEFAULT_PLATFORM_CMS_CONTENT.staticPages?.privacyPolicy ??
        "",
      termsOfService:
        merged.staticPages?.termsOfService ??
        DEFAULT_PLATFORM_CMS_CONTENT.staticPages?.termsOfService ??
        "",
      refundPolicy:
        merged.staticPages?.refundPolicy ??
        DEFAULT_PLATFORM_CMS_CONTENT.staticPages?.refundPolicy ??
        "",
    },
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
  faviconUrl: null,
  defaultTheme: "system",
  accentColor: "#7c3aed",
  defaultCurrency: "INR",
  defaultTimezone: "UTC",
  supportedLanguages: ["en", "hi", "es"],
  maintenanceMode: false,
  maintenanceMessage:
    "Scheduled platform maintenance is underway. Learners and teachers will regain access shortly.",
  allowRegistration: true,
  allowTeacherApplications: true,
  freeDailyAiLimit: 10,
  proDailyAiLimit: 60,
  emailConfigured: false,
  emailProviderSummary: "Development / console log fallback",
};

function computeEmailStatus(): { emailConfigured: boolean; emailProviderSummary: string } {
  const configured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  return {
    emailConfigured: configured,
    emailProviderSummary: configured
      ? `SMTP configured (${process.env.SMTP_HOST})`
      : "Development / console log fallback",
  };
}

function normalizeSettingsDto(
  src: Omit<Partial<PlatformSettingsDto>, "updatedAt"> & { updatedAt?: Date | string },
): PlatformSettingsDto {
  const emailStatus = computeEmailStatus();
  return {
    ...DEFAULT_SETTINGS_BASE,
    ...src,
    supportPhone: src.supportPhone ?? "",
    supportAddress: src.supportAddress ?? "",
    copyrightEntity: src.copyrightEntity ?? src.siteName ?? "SkillSphere",
    logoUrl: src.logoUrl ?? null,
    faviconUrl: src.faviconUrl ?? null,
    defaultTheme: src.defaultTheme ?? "system",
    accentColor: src.accentColor ?? "#7c3aed",
    defaultCurrency: src.defaultCurrency ?? "INR",
    defaultTimezone: src.defaultTimezone ?? "UTC",
    supportedLanguages: src.supportedLanguages?.length
      ? [...src.supportedLanguages]
      : ["en", "hi", "es"],
    emailConfigured: emailStatus.emailConfigured,
    emailProviderSummary: emailStatus.emailProviderSummary,
    updatedAt:
      typeof src.updatedAt === "string"
        ? src.updatedAt
        : src.updatedAt
          ? src.updatedAt.toISOString()
          : new Date().toISOString(),
  };
}

function isoDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function buildDateRangeKeys(rangeDays: number): string[] {
  const keys: string[] = [];
  const today = new Date();
  for (let i = rangeDays - 1; i >= 0; i -= 1) {
    const dt = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
    keys.push(isoDateKey(dt));
  }
  return keys;
}

function measureDirectoryUsage(dirPath: string): { totalFiles: number; totalBytes: number } {
  if (!fs.existsSync(dirPath)) {
    return { totalFiles: 0, totalBytes: 0 };
  }
  let totalFiles = 0;
  let totalBytes = 0;
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        try {
          const stat = fs.statSync(fullPath);
          totalFiles += 1;
          totalBytes += stat.size;
        } catch {
          // ignore transient file reads
        }
      }
    }
  }
  return { totalFiles, totalBytes };
}

export class AdminRepository {
  private inMemorySettings: PlatformSettingsDto = {
    ...DEFAULT_SETTINGS_BASE,
    ...computeEmailStatus(),
    updatedAt: new Date().toISOString(),
  };

  private inMemoryCms: PlatformCmsStateDto = {
    draft: cloneCmsContent(DEFAULT_PLATFORM_CMS_CONTENT),
    published: cloneCmsContent(DEFAULT_PLATFORM_CMS_CONTENT),
    publishedAt: null,
    updatedAt: new Date().toISOString(),
  };

  private readonly inMemoryContacts = new Map<string, ContactSubmissionDto>();
  private readonly inMemoryFlags = new Map<string, FeatureFlagDto>();
  private readonly inMemoryCoupons = new Map<string, CouponDto>();
  private readonly inMemoryCampaigns = new Map<string, MarketingCampaignDto>();

  constructor(
    private readonly authRepo: IAuthRepository,
    private readonly courseRepo: ICourseRepository,
    private readonly learningRepo: ILearningRepository,
    private readonly billingRepo: IBillingRepository,
    private readonly teacherRepo: ITeacherRepository,
    private readonly aiRepo: IAiRepository,
  ) {
    const now = new Date().toISOString();
    for (const f of DEFAULT_FEATURE_FLAGS) {
      this.inMemoryFlags.set(f.key, {
        id: f.key,
        key: f.key,
        name: f.name,
        description: f.description,
        enabled: f.enabled,
        rolloutPercent: f.rolloutPercent,
        allowedRoles: [...f.allowedRoles],
        scheduledStartAt: null,
        scheduledEndAt: null,
        settings: { ...f.settings },
        updatedByEmail: null,
        updatedAt: now,
      });
    }
  }

  private isMongoReady(): boolean {
    return mongoose.connection.readyState === 1;
  }

  public async getSettings(): Promise<PlatformSettingsDto> {
    if (!this.isMongoReady()) {
      return normalizeSettingsDto(this.inMemorySettings);
    }
    const existing = await PlatformSettingsModel.findOne({ key: "default" }).lean();
    if (existing) {
      return normalizeSettingsDto(existing);
    }
    try {
      const created = await PlatformSettingsModel.findOneAndUpdate(
        { key: "default" },
        { $setOnInsert: { key: "default" } },
        { new: true, upsert: true },
      ).lean();
      return normalizeSettingsDto(created!);
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        const retryDoc = await PlatformSettingsModel.findOne({ key: "default" }).lean();
        if (retryDoc) return normalizeSettingsDto(retryDoc);
      }
      throw error;
    }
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
    let doc = existing;
    if (!doc) {
      try {
        doc = await PlatformContentModel.findOneAndUpdate(
          { key: "default" },
          { $setOnInsert: { key: "default" } },
          { new: true, upsert: true },
        ).lean();
      } catch (error) {
        if ((error as { code?: number })?.code === 11000) {
          doc = await PlatformContentModel.findOne({ key: "default" }).lean();
        } else {
          throw error;
        }
      }
    }
    if (!doc) {
      throw new Error("Unable to initialize platform content state");
    }
    return {
      draft: cloneCmsContent(doc.draft),
      published: cloneCmsContent(doc.published),
      publishedAt: doc.publishedAt ? doc.publishedAt.toISOString() : null,
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  public async getPublicStats(): Promise<PublicPlatformStatsDto> {
    if (!this.isMongoReady()) {
      const users =
        this.authRepo instanceof InMemoryAuthRepository ? [...this.authRepo.users.values()] : [];
      const courses =
        this.courseRepo instanceof InMemoryCourseRepository
          ? [...this.courseRepo.courses.values()]
          : [];
      const published = courses.filter((c) => c.status === "published");
      const totalReviews = published.reduce((sum, c) => sum + c.ratingCount, 0);
      const weightedRating = published.reduce((sum, c) => sum + c.ratingAverage * c.ratingCount, 0);
      return {
        totalStudents: users.filter((u) => u.status === "active" && u.adminRole === "none").length,
        totalPublishedCourses: published.length,
        totalInstructors: users.filter(
          (u) => u.status === "active" && u.capabilities.teacher && u.teacherStatus === "approved",
        ).length,
        totalReviews,
        satisfactionPercent:
          totalReviews > 0 ? Math.round((weightedRating / totalReviews / 5) * 100) : null,
      };
    }

    const [totalStudents, totalPublishedCourses, totalInstructors, ratingAgg] = await Promise.all([
      UserModel.countDocuments({ status: "active", adminRole: "none" }),
      CourseModel.countDocuments({ status: "published" }),
      UserModel.countDocuments({
        status: "active",
        "capabilities.teacher": true,
        teacherStatus: "approved",
      }),
      CourseModel.aggregate<{ totalReviews: number; weightedSum: number }>([
        { $match: { status: "published", ratingCount: { $gt: 0 } } },
        {
          $group: {
            _id: null,
            totalReviews: { $sum: "$ratingCount" },
            weightedSum: { $sum: { $multiply: ["$ratingAverage", "$ratingCount"] } },
          },
        },
      ]),
    ]);

    const agg = ratingAgg[0];
    const totalReviews = agg?.totalReviews ?? 0;
    const satisfactionPercent =
      totalReviews > 0 && agg ? Math.round((agg.weightedSum / totalReviews / 5) * 100) : null;

    return {
      totalStudents,
      totalPublishedCourses,
      totalInstructors,
      totalReviews,
      satisfactionPercent,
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

  public async listFeatureFlags(): Promise<FeatureFlagDto[]> {
    if (!this.isMongoReady()) {
      return [...this.inMemoryFlags.values()].sort((a, b) => a.key.localeCompare(b.key));
    }
    let docs = await FeatureFlagModel.find({}).sort({ key: 1 }).lean();
    if (docs.length < DEFAULT_FEATURE_FLAGS.length) {
      for (const def of DEFAULT_FEATURE_FLAGS) {
        await FeatureFlagModel.updateOne({ key: def.key }, { $setOnInsert: def }, { upsert: true });
      }
      docs = await FeatureFlagModel.find({}).sort({ key: 1 }).lean();
    }
    return docs.map((d) => ({
      id: d._id.toString(),
      key: d.key,
      name: d.name,
      description: d.description,
      enabled: d.enabled,
      rolloutPercent: d.rolloutPercent,
      allowedRoles: [...d.allowedRoles],
      scheduledStartAt: d.scheduledStartAt ? d.scheduledStartAt.toISOString() : null,
      scheduledEndAt: d.scheduledEndAt ? d.scheduledEndAt.toISOString() : null,
      settings: (d.settings ?? {}) as Record<string, string | number | boolean>,
      updatedByEmail: d.updatedByEmail ?? null,
      updatedAt: d.updatedAt.toISOString(),
    }));
  }

  public async getPublicFeatureFlags(): Promise<FeatureFlagSettingDto[]> {
    const flags = await this.listFeatureFlags();
    return flags.map((f) => ({
      key: f.key,
      enabled: f.enabled,
      rolloutPercent: f.rolloutPercent,
      allowedRoles: f.allowedRoles,
      scheduledStartAt: f.scheduledStartAt,
      scheduledEndAt: f.scheduledEndAt,
    }));
  }

  public async updateFeatureFlag(
    key: FeatureFlagKey,
    input: UpdateFeatureFlagInput,
    actorEmail: string | null,
  ): Promise<FeatureFlagDto | null> {
    if (!this.isMongoReady()) {
      const existing = this.inMemoryFlags.get(key);
      if (!existing) return null;
      const updated: FeatureFlagDto = {
        ...existing,
        enabled: input.enabled,
        rolloutPercent: input.rolloutPercent,
        allowedRoles: [...input.allowedRoles],
        scheduledStartAt: input.scheduledStartAt ?? null,
        scheduledEndAt: input.scheduledEndAt ?? null,
        settings: input.settings ? { ...existing.settings, ...input.settings } : existing.settings,
        updatedByEmail: actorEmail,
        updatedAt: new Date().toISOString(),
      };
      this.inMemoryFlags.set(key, updated);
      return { ...updated };
    }
    const doc = await FeatureFlagModel.findOneAndUpdate(
      { key },
      {
        $set: {
          enabled: input.enabled,
          rolloutPercent: input.rolloutPercent,
          allowedRoles: input.allowedRoles,
          scheduledStartAt: input.scheduledStartAt ? new Date(input.scheduledStartAt) : null,
          scheduledEndAt: input.scheduledEndAt ? new Date(input.scheduledEndAt) : null,
          ...(input.settings ? { settings: input.settings } : {}),
          updatedByEmail: actorEmail,
        },
      },
      { new: true },
    ).lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      key: doc.key,
      name: doc.name,
      description: doc.description,
      enabled: doc.enabled,
      rolloutPercent: doc.rolloutPercent,
      allowedRoles: [...doc.allowedRoles],
      scheduledStartAt: doc.scheduledStartAt ? doc.scheduledStartAt.toISOString() : null,
      scheduledEndAt: doc.scheduledEndAt ? doc.scheduledEndAt.toISOString() : null,
      settings: (doc.settings ?? {}) as Record<string, string | number | boolean>,
      updatedByEmail: doc.updatedByEmail ?? null,
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  public async listCoupons(): Promise<CouponDto[]> {
    if (!this.isMongoReady()) {
      return [...this.inMemoryCoupons.values()].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
    }
    const docs = await CouponModel.find({}).sort({ createdAt: -1 }).limit(200).lean();
    return docs.map((d) => ({
      id: d._id.toString(),
      code: d.code,
      description: d.description,
      discountType: d.discountType,
      discountValue: d.discountValue,
      currency: d.currency,
      applicableTo: d.applicableTo,
      minOrderAmount: d.minOrderAmount,
      maxUses: d.maxUses,
      usedCount: d.usedCount,
      isActive: d.isActive,
      expiresAt: d.expiresAt ? d.expiresAt.toISOString() : null,
      createdByEmail: d.createdByEmail ?? null,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    }));
  }

  public async findActiveCouponByCode(code: string): Promise<CouponDto | null> {
    const normalized = code.trim().toUpperCase();
    const now = new Date();
    const all = await this.listCoupons();
    const found = all.find((c) => c.code === normalized);
    if (!found || !found.isActive) return null;
    if (found.expiresAt && new Date(found.expiresAt) <= now) return null;
    if (found.maxUses !== null && found.usedCount >= found.maxUses) return null;
    return found;
  }

  public async createCoupon(
    input: CreateCouponInput,
    actorEmail: string | null,
  ): Promise<CouponDto> {
    if (!this.isMongoReady()) {
      for (const c of this.inMemoryCoupons.values()) {
        if (c.code === input.code) {
          throw new Error("DUPLICATE_COUPON");
        }
      }
      const now = new Date().toISOString();
      const dto: CouponDto = {
        id: new mongoose.Types.ObjectId().toString(),
        code: input.code,
        description: input.description,
        discountType: input.discountType,
        discountValue: input.discountValue,
        currency: input.currency,
        applicableTo: input.applicableTo,
        minOrderAmount: input.minOrderAmount,
        maxUses: input.maxUses ?? null,
        usedCount: 0,
        isActive: input.isActive,
        expiresAt: input.expiresAt ?? null,
        createdByEmail: actorEmail,
        createdAt: now,
        updatedAt: now,
      };
      this.inMemoryCoupons.set(dto.id, dto);
      return { ...dto };
    }
    const created = await CouponModel.create({
      code: input.code,
      description: input.description,
      discountType: input.discountType,
      discountValue: input.discountValue,
      currency: input.currency,
      applicableTo: input.applicableTo,
      minOrderAmount: input.minOrderAmount,
      maxUses: input.maxUses ?? null,
      isActive: input.isActive,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      createdByEmail: actorEmail,
    });
    return {
      id: created._id.toString(),
      code: created.code,
      description: created.description,
      discountType: created.discountType,
      discountValue: created.discountValue,
      currency: created.currency,
      applicableTo: created.applicableTo,
      minOrderAmount: created.minOrderAmount,
      maxUses: created.maxUses,
      usedCount: created.usedCount,
      isActive: created.isActive,
      expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
      createdByEmail: created.createdByEmail ?? null,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  }

  public async updateCoupon(id: string, input: UpdateCouponInput): Promise<CouponDto | null> {
    if (!this.isMongoReady()) {
      const existing = this.inMemoryCoupons.get(id);
      if (!existing) return null;
      const updated: CouponDto = {
        ...existing,
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.discountValue !== undefined ? { discountValue: input.discountValue } : {}),
        ...(input.maxUses !== undefined ? { maxUses: input.maxUses } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
        updatedAt: new Date().toISOString(),
      };
      this.inMemoryCoupons.set(id, updated);
      return { ...updated };
    }
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const setFields: Record<string, unknown> = {};
    if (input.description !== undefined) setFields.description = input.description;
    if (input.discountValue !== undefined) setFields.discountValue = input.discountValue;
    if (input.maxUses !== undefined) setFields.maxUses = input.maxUses;
    if (input.isActive !== undefined) setFields.isActive = input.isActive;
    if (input.expiresAt !== undefined) {
      setFields.expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
    }
    const doc = await CouponModel.findByIdAndUpdate(id, { $set: setFields }, { new: true }).lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      code: doc.code,
      description: doc.description,
      discountType: doc.discountType,
      discountValue: doc.discountValue,
      currency: doc.currency,
      applicableTo: doc.applicableTo,
      minOrderAmount: doc.minOrderAmount,
      maxUses: doc.maxUses,
      usedCount: doc.usedCount,
      isActive: doc.isActive,
      expiresAt: doc.expiresAt ? doc.expiresAt.toISOString() : null,
      createdByEmail: doc.createdByEmail ?? null,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  public async deleteCoupon(id: string): Promise<boolean> {
    if (!this.isMongoReady()) {
      return this.inMemoryCoupons.delete(id);
    }
    if (!mongoose.Types.ObjectId.isValid(id)) return false;
    const res = await CouponModel.deleteOne({ _id: id });
    return res.deletedCount > 0;
  }

  public async incrementCouponUsage(code: string): Promise<void> {
    const normalized = code.trim().toUpperCase();
    if (!this.isMongoReady()) {
      for (const coupon of this.inMemoryCoupons.values()) {
        if (coupon.code === normalized) {
          coupon.usedCount += 1;
          coupon.updatedAt = new Date().toISOString();
          return;
        }
      }
      return;
    }
    await CouponModel.updateOne({ code: normalized }, { $inc: { usedCount: 1 } });
  }

  public async listMarketingCampaigns(): Promise<MarketingCampaignDto[]> {
    if (!this.isMongoReady()) {
      return [...this.inMemoryCampaigns.values()].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
    }
    const docs = await MarketingCampaignModel.find({}).sort({ createdAt: -1 }).limit(100).lean();
    return docs.map((d) => ({
      id: d._id.toString(),
      name: d.name,
      channel: d.channel,
      status: d.status,
      headline: d.headline,
      body: d.body,
      ctaLabel: d.ctaLabel,
      ctaLink: d.ctaLink,
      couponCode: d.couponCode ?? null,
      emailSubject: d.emailSubject ?? "",
      targetAudience: d.targetAudience,
      impressionsCount: d.impressionsCount,
      clicksCount: d.clicksCount,
      conversionsCount: d.conversionsCount,
      startsAt: d.startsAt ? d.startsAt.toISOString() : null,
      endsAt: d.endsAt ? d.endsAt.toISOString() : null,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    }));
  }

  public async createMarketingCampaign(
    input: CreateMarketingCampaignInput,
  ): Promise<MarketingCampaignDto> {
    if (!this.isMongoReady()) {
      const now = new Date().toISOString();
      const dto: MarketingCampaignDto = {
        id: new mongoose.Types.ObjectId().toString(),
        name: input.name,
        channel: input.channel,
        status: input.status,
        headline: input.headline,
        body: input.body,
        ctaLabel: input.ctaLabel,
        ctaLink: input.ctaLink,
        couponCode: input.couponCode ?? null,
        emailSubject: input.emailSubject ?? "",
        targetAudience: input.targetAudience,
        impressionsCount: 0,
        clicksCount: 0,
        conversionsCount: 0,
        startsAt: input.startsAt ?? null,
        endsAt: input.endsAt ?? null,
        createdAt: now,
        updatedAt: now,
      };
      this.inMemoryCampaigns.set(dto.id, dto);
      return { ...dto };
    }
    const created = await MarketingCampaignModel.create({
      ...input,
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
    });
    return {
      id: created._id.toString(),
      name: created.name,
      channel: created.channel,
      status: created.status,
      headline: created.headline,
      body: created.body,
      ctaLabel: created.ctaLabel,
      ctaLink: created.ctaLink,
      couponCode: created.couponCode ?? null,
      emailSubject: created.emailSubject ?? "",
      targetAudience: created.targetAudience,
      impressionsCount: created.impressionsCount,
      clicksCount: created.clicksCount,
      conversionsCount: created.conversionsCount,
      startsAt: created.startsAt ? created.startsAt.toISOString() : null,
      endsAt: created.endsAt ? created.endsAt.toISOString() : null,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  }

  public async updateMarketingCampaign(
    id: string,
    input: UpdateMarketingCampaignInput,
  ): Promise<MarketingCampaignDto | null> {
    if (!this.isMongoReady()) {
      const existing = this.inMemoryCampaigns.get(id);
      if (!existing) return null;
      const updated: MarketingCampaignDto = {
        ...existing,
        ...input,
        updatedAt: new Date().toISOString(),
      };
      this.inMemoryCampaigns.set(id, updated);
      return { ...updated };
    }
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const setFields: Record<string, unknown> = { ...input };
    if (input.startsAt !== undefined) {
      setFields.startsAt = input.startsAt ? new Date(input.startsAt) : null;
    }
    if (input.endsAt !== undefined) {
      setFields.endsAt = input.endsAt ? new Date(input.endsAt) : null;
    }
    const doc = await MarketingCampaignModel.findByIdAndUpdate(
      id,
      { $set: setFields },
      { new: true },
    ).lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      name: doc.name,
      channel: doc.channel,
      status: doc.status,
      headline: doc.headline,
      body: doc.body,
      ctaLabel: doc.ctaLabel,
      ctaLink: doc.ctaLink,
      couponCode: doc.couponCode ?? null,
      emailSubject: doc.emailSubject ?? "",
      targetAudience: doc.targetAudience,
      impressionsCount: doc.impressionsCount,
      clicksCount: doc.clicksCount,
      conversionsCount: doc.conversionsCount,
      startsAt: doc.startsAt ? doc.startsAt.toISOString() : null,
      endsAt: doc.endsAt ? doc.endsAt.toISOString() : null,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  public async deleteMarketingCampaign(id: string): Promise<boolean> {
    if (!this.isMongoReady()) {
      return this.inMemoryCampaigns.delete(id);
    }
    if (!mongoose.Types.ObjectId.isValid(id)) return false;
    const res = await MarketingCampaignModel.deleteOne({ _id: id });
    return res.deletedCount > 0;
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
        if (
          target === "students" &&
          (u.capabilities.teacher || normalizeAdminRole(u.adminRole) !== "none")
        ) {
          continue;
        }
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

  public async updateCourseDiscount(courseId: string, discountPercent: number): Promise<boolean> {
    if (!this.isMongoReady()) {
      if (this.courseRepo instanceof InMemoryCourseRepository) {
        const c = this.courseRepo.courses.get(courseId);
        if (!c) return false;
        c.pricing.discountPercent = c.pricing.isFree ? 0 : discountPercent;
        c.updatedAt = new Date();
        return true;
      }
      return false;
    }
    if (!mongoose.Types.ObjectId.isValid(courseId)) return false;
    const res = await CourseModel.updateOne(
      { _id: courseId },
      { $set: { "pricing.discountPercent": discountPercent } },
    );
    return res.matchedCount > 0;
  }

  public async countActiveSuperAdmins(): Promise<number> {
    if (!this.isMongoReady()) {
      if (this.authRepo instanceof InMemoryAuthRepository) {
        let count = 0;
        for (const u of this.authRepo.users.values()) {
          if (u.status === "active" && normalizeAdminRole(u.adminRole) === "super_admin") {
            count += 1;
          }
        }
        return count;
      }
      return 1;
    }
    return UserModel.countDocuments({
      status: "active",
      adminRole: { $in: ["super_admin", "owner"] },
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
    adminPermissions?: AdminPermission[],
    teacherApproved?: boolean,
  ): Promise<StoredUserRecord | null> {
    const resolvedPermissions = resolveAdminPermissions(adminRole, adminPermissions);
    if (!this.isMongoReady()) {
      if (this.authRepo instanceof InMemoryAuthRepository) {
        const user = this.authRepo.users.get(userId);
        if (!user) return null;
        user.adminRole = adminRole;
        user.adminPermissions = resolvedPermissions;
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
    const update: Record<string, unknown> = {
      adminRole,
      adminPermissions: resolvedPermissions,
    };
    if (teacherApproved !== undefined) {
      update["capabilities.teacher"] = teacherApproved;
      update.teacherStatus = teacherApproved ? "approved" : "none";
    }
    await UserModel.updateOne({ _id: userId }, { $set: update });
    return this.authRepo.findUserById(userId);
  }

  public async createAdminAccount(input: {
    fullName: string;
    email: string;
    passwordHash: string;
    adminRole: "admin" | "super_admin";
    adminPermissions: AdminPermission[];
  }): Promise<StoredUserRecord> {
    const created = await this.authRepo.createUser({
      fullName: input.fullName,
      email: input.email,
      passwordHash: input.passwordHash,
    });
    await this.authRepo.markEmailVerified(created.id, new Date());
    const permissions =
      input.adminRole === "super_admin"
        ? [...ALL_ADMIN_PERMISSIONS]
        : resolveAdminPermissions("admin", input.adminPermissions);
    const updated = await this.updateUserRole(created.id, input.adminRole, permissions);
    return updated ?? created;
  }

  public async updateUserAiQuota(
    userId: string,
    customDailyAiLimit: number | null,
  ): Promise<StoredUserRecord | null> {
    if (!this.isMongoReady()) {
      if (this.authRepo instanceof InMemoryAuthRepository) {
        const user = this.authRepo.users.get(userId);
        if (!user) return null;
        user.customDailyAiLimit = customDailyAiLimit;
        user.updatedAt = new Date();
        return { ...user, capabilities: { ...user.capabilities } };
      }
      return null;
    }
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    await UserModel.updateOne({ _id: userId }, { $set: { customDailyAiLimit } });
    return this.authRepo.findUserById(userId);
  }

  public async deleteUserAccount(userId: string): Promise<boolean> {
    await this.authRepo.revokeAllUserSessions(userId, "account_deleted_by_admin");
    if (!this.isMongoReady()) {
      if (this.authRepo instanceof InMemoryAuthRepository) {
        return this.authRepo.users.delete(userId);
      }
      return false;
    }
    if (!mongoose.Types.ObjectId.isValid(userId)) return false;
    const res = await UserModel.deleteOne({ _id: userId });
    return res.deletedCount > 0;
  }

  public async listUsers(query: {
    q: string;
    role: "all" | "student" | "teacher" | "admin" | "super_admin";
    status: "all" | "active" | "suspended";
    page: number;
    limit: number;
  }): Promise<PaginatedResult<AdminUserSummaryDto>> {
    const qLower = query.q.trim().toLowerCase();

    let total = 0;
    let pageUsers: StoredUserRecord[] = [];
    if (!this.isMongoReady()) {
      const allUsers =
        this.authRepo instanceof InMemoryAuthRepository ? [...this.authRepo.users.values()] : [];
      const filtered = allUsers.filter((u) => {
        const normRole = normalizeAdminRole(u.adminRole);
        if (query.status !== "all" && u.status !== query.status) return false;
        if (query.role === "teacher" && !u.capabilities.teacher) return false;
        if (query.role === "admin" && normRole !== "admin") return false;
        if (query.role === "super_admin" && normRole !== "super_admin") return false;
        if (query.role === "student" && (normRole !== "none" || u.capabilities.teacher)) {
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
      else if (query.role === "super_admin") filter.adminRole = { $in: ["super_admin", "owner"] };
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
        adminRole: normalizeAdminRole(doc.adminRole),
        adminPermissions: resolveAdminPermissions(doc.adminRole, doc.adminPermissions),
        subscriptionTier: doc.subscriptionTier ?? "free",
        customDailyAiLimit: doc.customDailyAiLimit ?? null,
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
        const normRole = normalizeAdminRole(u.adminRole);
        return {
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          capabilities: { ...u.capabilities },
          teacherStatus: u.teacherStatus,
          adminRole: normRole,
          adminPermissions: resolveAdminPermissions(normRole, u.adminPermissions),
          subscriptionTier: u.subscriptionTier ?? "free",
          customDailyAiLimit: u.customDailyAiLimit ?? null,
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

  public async getUserDetail(userId: string): Promise<AdminUserDetailDto | null> {
    const user = await this.authRepo.findUserById(userId);
    if (!user) return null;

    const [enrollments, certificates, auditRes, activeSessions] = await Promise.all([
      this.learningRepo.listUserEnrollments(user.id),
      this.learningRepo.listUserCertificates(user.id),
      queryAuditLogs({ actorOrTargetUserId: user.id, page: 1, limit: 25 }),
      this.authRepo.listActiveSessionsForUser(user.id),
    ]);
    const normRole = normalizeAdminRole(user.adminRole);

    return {
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        capabilities: { ...user.capabilities },
        teacherStatus: user.teacherStatus,
        adminRole: normRole,
        adminPermissions: resolveAdminPermissions(normRole, user.adminPermissions),
        subscriptionTier: user.subscriptionTier ?? "free",
        customDailyAiLimit: user.customDailyAiLimit ?? null,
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

  public async listTeachersDirectory(): Promise<AdminTeacherDirectoryItemDto[]> {
    const billingSettings = await this.billingRepo.getBillingSettings();
    const defaultComm = billingSettings.platformCommissionPercent;

    if (!this.isMongoReady()) {
      const profiles =
        this.teacherRepo instanceof InMemoryTeacherRepository
          ? [...this.teacherRepo.profiles.values()]
          : [];
      const courses =
        this.courseRepo instanceof InMemoryCourseRepository
          ? [...this.courseRepo.courses.values()]
          : [];
      const payments = await this.billingRepo.listAllPayments();
      const payouts = await this.billingRepo.listAllPayouts();

      return Promise.all(
        profiles.map(async (profile) => {
          const user = await this.authRepo.findUserById(profile.userId);
          const tCourses = courses.filter((c) => c.teacherId === profile.userId);
          const tPayments = payments.filter(
            (p) =>
              p.teacherId === profile.userId &&
              (isPaymentSettledStatus(p.status) || p.status === "partially_refunded"),
          );
          const tPayouts = payouts.filter(
            (po) => po.teacherId === profile.userId && po.status === "paid",
          );
          return {
            profileId: profile.id,
            userId: profile.userId,
            displayName: profile.displayName,
            email: user?.email ?? "",
            headline: profile.headline,
            status: user?.status ?? "active",
            isVerifiedEducator: profile.isVerifiedEducator,
            expertiseAreas: [...profile.expertiseAreas],
            coursesCount: tCourses.length,
            publishedCoursesCount: tCourses.filter((c) => c.status === "published").length,
            totalEnrollments: tCourses.reduce((sum, c) => sum + c.enrollmentCount, 0),
            grossRevenueInr: tPayments
              .filter((p) => p.currency === "INR")
              .reduce((sum, p) => sum + p.grossAmount, 0),
            grossRevenueUsd: tPayments
              .filter((p) => p.currency === "USD")
              .reduce((sum, p) => sum + p.grossAmount, 0),
            customCommissionPercent: profile.customCommissionPercent ?? null,
            effectiveCommissionPercent: profile.customCommissionPercent ?? defaultComm,
            totalPaidOutInr: tPayouts
              .filter((po) => po.currency === "INR")
              .reduce((sum, po) => sum + po.amount, 0),
            approvedAt: profile.approvedAt.toISOString(),
            updatedAt: profile.updatedAt.toISOString(),
          };
        }),
      );
    }

    const [profileDocs, courses, paidPayments, paidPayouts] = await Promise.all([
      TeacherProfileModel.find({}).sort({ approvedAt: -1 }).limit(200).lean(),
      CourseModel.find({}).select("teacherId status enrollmentCount").lean(),
      PaymentModel.find({
        status: { $in: ["captured", "paid", "partially_refunded"] },
        teacherId: { $ne: null },
      })
        .select("teacherId currency grossAmount")
        .lean(),
      PayoutModel.find({ status: "paid" }).select("teacherId currency amount").lean(),
    ]);

    const userIds = profileDocs.map((p) => p.userId);
    const userDocs = await UserModel.find({ _id: { $in: userIds } })
      .select("email status")
      .lean();
    const userMap = new Map(userDocs.map((u) => [u._id.toString(), u]));

    return profileDocs.map((profile) => {
      const uid = profile.userId.toString();
      const u = userMap.get(uid);
      const tCourses = courses.filter((c) => c.teacherId.toString() === uid);
      const tPayments = paidPayments.filter((p) => p.teacherId?.toString() === uid);
      const tPayouts = paidPayouts.filter((po) => po.teacherId.toString() === uid);
      return {
        profileId: profile._id.toString(),
        userId: uid,
        displayName: profile.displayName,
        email: u?.email ?? "",
        headline: profile.headline,
        status: u?.status ?? "active",
        isVerifiedEducator: profile.isVerifiedEducator,
        expertiseAreas: [...profile.expertiseAreas],
        coursesCount: tCourses.length,
        publishedCoursesCount: tCourses.filter((c) => c.status === "published").length,
        totalEnrollments: tCourses.reduce((sum, c) => sum + c.enrollmentCount, 0),
        grossRevenueInr: tPayments
          .filter((p) => p.currency === "INR")
          .reduce((sum, p) => sum + p.grossAmount, 0),
        grossRevenueUsd: tPayments
          .filter((p) => p.currency === "USD")
          .reduce((sum, p) => sum + p.grossAmount, 0),
        customCommissionPercent: profile.customCommissionPercent ?? null,
        effectiveCommissionPercent: profile.customCommissionPercent ?? defaultComm,
        totalPaidOutInr: tPayouts
          .filter((po) => po.currency === "INR")
          .reduce((sum, po) => sum + po.amount, 0),
        approvedAt: profile.approvedAt.toISOString(),
        updatedAt: profile.updatedAt.toISOString(),
      };
    });
  }

  public async updateTeacherCommission(
    profileId: string,
    customCommissionPercent: number | null,
  ): Promise<boolean> {
    if (!this.isMongoReady()) {
      if (this.teacherRepo instanceof InMemoryTeacherRepository) {
        const profile = [...this.teacherRepo.profiles.values()].find(
          (p) => p.id === profileId || p.userId === profileId,
        );
        if (!profile) return false;
        profile.customCommissionPercent = customCommissionPercent;
        profile.updatedAt = new Date();
        return true;
      }
      return false;
    }
    if (!mongoose.Types.ObjectId.isValid(profileId)) return false;
    const res = await TeacherProfileModel.updateOne(
      { _id: profileId },
      { $set: { customCommissionPercent } },
    );
    return res.matchedCount > 0;
  }

  public async getTeacherCommissionByUserId(userId: string): Promise<number | null> {
    const profile = await this.teacherRepo.findTeacherProfileByUserId(userId);
    return profile?.customCommissionPercent ?? null;
  }

  public async getAiOverview(): Promise<AdminAiOverviewDto> {
    const settings = await this.getSettings();
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const dayStart = new Date(
      Date.UTC(
        new Date().getUTCFullYear(),
        new Date().getUTCMonth(),
        new Date().getUTCDate(),
        0,
        0,
        0,
        0,
      ),
    );
    const providerConfigured = Boolean(
      process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.AI_SERVICE_URL,
    );
    const providerName = process.env.AI_PROVIDER ?? "SkillSphere AI Service";
    const modelName = process.env.AI_MODEL ?? "gemini-2.5-flash / deterministic";

    if (!this.isMongoReady()) {
      const interactions =
        this.aiRepo instanceof InMemoryAiRepository ? this.aiRepo.interactions : [];
      const in30 = interactions.filter((i) => i.createdAt >= thirtyDaysAgo);
      const todayCount = in30.filter((i) => i.createdAt >= dayStart).length;
      const featureMap = new Map<string, { events: number; cost: number }>();
      const dailyMap = new Map<string, { events: number; cost: number }>();
      const userCountMap = new Map<string, number>();

      for (const k of buildDateRangeKeys(14)) {
        dailyMap.set(k, { events: 0, cost: 0 });
      }
      for (const item of in30) {
        const curF = featureMap.get(item.featureType) ?? { events: 0, cost: 0 };
        curF.events += 1;
        curF.cost += item.estimatedCostUsd;
        featureMap.set(item.featureType, curF);

        const dayKey = isoDateKey(item.createdAt);
        if (dailyMap.has(dayKey)) {
          const curD = dailyMap.get(dayKey)!;
          curD.events += 1;
          curD.cost += item.estimatedCostUsd;
        }
        userCountMap.set(item.userId, (userCountMap.get(item.userId) ?? 0) + 1);
      }

      const topEntries = [...userCountMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
      const topUsers = await Promise.all(
        topEntries.map(async ([userId, events30d]) => {
          const u = await this.authRepo.findUserById(userId);
          return {
            userId,
            fullName: u?.fullName ?? "Learner",
            email: u?.email ?? userId,
            subscriptionTier: u?.subscriptionTier ?? "free",
            events30d,
            customDailyAiLimit: u?.customDailyAiLimit ?? null,
          };
        }),
      );

      return {
        providerConfigured,
        providerName,
        modelName,
        healthStatus: providerConfigured ? "healthy" : "fallback",
        totalEvents30d: in30.length,
        eventsToday: todayCount,
        activeUsers30d: userCountMap.size,
        estimatedCostUsd30d: Number(
          in30.reduce((sum, i) => sum + i.estimatedCostUsd, 0).toFixed(4),
        ),
        freeDailyAiLimit: settings.freeDailyAiLimit,
        proDailyAiLimit: settings.proDailyAiLimit,
        featureBreakdown: [...featureMap.entries()].map(([feature, stats]) => ({
          feature,
          events: stats.events,
          estimatedCostUsd: Number(stats.cost.toFixed(4)),
        })),
        dailySeries: [...dailyMap.entries()].map(([date, stats]) => ({
          date,
          events: stats.events,
          estimatedCostUsd: Number(stats.cost.toFixed(4)),
        })),
        topUsers,
      };
    }

    const [docs, todayCount] = await Promise.all([
      AiInteractionModel.find({ createdAt: { $gte: thirtyDaysAgo } })
        .select("userId featureType estimatedCostUsd createdAt")
        .lean(),
      AiInteractionModel.countDocuments({ createdAt: { $gte: dayStart } }),
    ]);

    const featureMap = new Map<string, { events: number; cost: number }>();
    const dailyMap = new Map<string, { events: number; cost: number }>();
    const userCountMap = new Map<string, number>();

    for (const k of buildDateRangeKeys(14)) {
      dailyMap.set(k, { events: 0, cost: 0 });
    }
    for (const doc of docs) {
      const curF = featureMap.get(doc.featureType) ?? { events: 0, cost: 0 };
      curF.events += 1;
      curF.cost += doc.estimatedCostUsd;
      featureMap.set(doc.featureType, curF);

      const dayKey = isoDateKey(doc.createdAt);
      if (dailyMap.has(dayKey)) {
        const curD = dailyMap.get(dayKey)!;
        curD.events += 1;
        curD.cost += doc.estimatedCostUsd;
      }
      const uid = doc.userId.toString();
      userCountMap.set(uid, (userCountMap.get(uid) ?? 0) + 1);
    }

    const topEntries = [...userCountMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const topUserDocs = await UserModel.find({
      _id: { $in: topEntries.map(([id]) => id) },
    })
      .select("fullName email subscriptionTier customDailyAiLimit")
      .lean();
    const topUserMap = new Map(topUserDocs.map((u) => [u._id.toString(), u]));

    return {
      providerConfigured,
      providerName,
      modelName,
      healthStatus: providerConfigured ? "healthy" : "fallback",
      totalEvents30d: docs.length,
      eventsToday: todayCount,
      activeUsers30d: userCountMap.size,
      estimatedCostUsd30d: Number(docs.reduce((sum, i) => sum + i.estimatedCostUsd, 0).toFixed(4)),
      freeDailyAiLimit: settings.freeDailyAiLimit,
      proDailyAiLimit: settings.proDailyAiLimit,
      featureBreakdown: [...featureMap.entries()].map(([feature, stats]) => ({
        feature,
        events: stats.events,
        estimatedCostUsd: Number(stats.cost.toFixed(4)),
      })),
      dailySeries: [...dailyMap.entries()].map(([date, stats]) => ({
        date,
        events: stats.events,
        estimatedCostUsd: Number(stats.cost.toFixed(4)),
      })),
      topUsers: topEntries.map(([uid, events30d]) => {
        const u = topUserMap.get(uid);
        return {
          userId: uid,
          fullName: u?.fullName ?? "Learner",
          email: u?.email ?? uid,
          subscriptionTier: u?.subscriptionTier ?? "free",
          events30d,
          customDailyAiLimit: u?.customDailyAiLimit ?? null,
        };
      }),
    };
  }

  public async getSystemHealth(): Promise<AdminSystemHealthDto> {
    const settings = await this.getSettings();
    const emailStatus = computeEmailStatus();
    const storagePath = path.resolve(process.cwd(), "storage");
    const storage = measureDirectoryUsage(storagePath);

    let dbStatus: "connected" | "disconnected" = "disconnected";
    let dbName = "in-memory";
    let collectionsCount = 0;
    let documentsCount = 0;
    let dataSizeBytes = 0;
    let storageSizeBytes = 0;
    let latencyMs = 0;
    let collectionSummary: Array<{ name: string; count: number }> = [];

    if (this.isMongoReady() && mongoose.connection.db) {
      const start = Date.now();
      try {
        await mongoose.connection.db.admin().ping();
        latencyMs = Date.now() - start;
        dbStatus = "connected";
        dbName = mongoose.connection.db.databaseName;
        const stats = await mongoose.connection.db.stats();
        collectionsCount = Number(stats.collections ?? 0);
        documentsCount = Number(stats.objects ?? 0);
        dataSizeBytes = Number(stats.dataSize ?? 0);
        storageSizeBytes = Number(stats.storageSize ?? 0);

        const [usersC, coursesC, enrollmentsC, paymentsC, certsC, flagsC, couponsC] =
          await Promise.all([
            UserModel.countDocuments({}),
            CourseModel.countDocuments({}),
            EnrollmentModel.countDocuments({}),
            PaymentModel.countDocuments({}),
            CertificateModel.countDocuments({}),
            FeatureFlagModel.countDocuments({}),
            CouponModel.countDocuments({}),
          ]);
        collectionSummary = [
          { name: "users", count: usersC },
          { name: "courses", count: coursesC },
          { name: "enrollments", count: enrollmentsC },
          { name: "payments", count: paymentsC },
          { name: "certificates", count: certsC },
          { name: "featureFlags", count: flagsC },
          { name: "coupons", count: couponsC },
        ];
      } catch {
        dbStatus = "disconnected";
      }
    }

    return {
      status: dbStatus === "connected" || !this.isMongoReady() ? "healthy" : "degraded",
      checkedAt: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      environment: process.env.NODE_ENV ?? "development",
      releaseVersion: process.env.APP_RELEASE_VERSION ?? "1.0.0",
      maintenanceMode: settings.maintenanceMode,
      database: {
        status: dbStatus,
        name: dbName,
        collectionsCount,
        documentsCount,
        dataSizeBytes,
        storageSizeBytes,
        latencyMs,
      },
      storage: {
        basePath: "apps/api/storage",
        totalFiles: storage.totalFiles,
        totalBytes: storage.totalBytes,
      },
      ai: {
        provider: process.env.AI_PROVIDER ?? "SkillSphere AI Service",
        model: process.env.AI_MODEL ?? "gemini-2.5-flash",
        configured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
        status: process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY ? "healthy" : "fallback",
      },
      email: {
        configured: emailStatus.emailConfigured,
        mode: emailStatus.emailProviderSummary,
      },
      backup: {
        recommendedSchedule: "Daily automated mongodump snapshot + weekly restore verification",
        lastVerifiedNote:
          "MongoDB Atlas / local mongodump backup runbook documented in docs/PRODUCTION_READINESS.md",
        collectionSummary,
      },
    };
  }

  public async listCertificates(q?: string): Promise<AdminCertificateSummaryDto[]> {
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

  public async getOverview(rangeDaysInput = 30): Promise<AdminOverviewDto> {
    const rangeDays = Math.min(90, Math.max(7, rangeDaysInput));
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const rangeStart = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000);
    const dateKeys = buildDateRangeKeys(rangeDays);
    const auditLogs = await queryAuditLogs({ page: 1, limit: 15 });

    const buildEmptyCharts = (): AdminOverviewChartSeriesDto => ({
      rangeDays,
      registrationsByDay: dateKeys.map((date) => ({ date, count: 0 })),
      enrollmentsByDay: dateKeys.map((date) => ({ date, count: 0 })),
      revenueByDay: dateKeys.map((date) => ({ date, amountInr: 0, amountUsd: 0 })),
      aiEventsByDay: dateKeys.map((date) => ({ date, count: 0 })),
    });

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
      const monthlyRevenueByCurrency: Record<string, number> = {};
      const liveSucceededRevenueByCurrency: Record<string, number> = {};
      const pendingRevenueByCurrency: Record<string, number> = {};
      const refundedRevenueByCurrency: Record<string, number> = {};
      let sandboxPaymentsCount = 0;

      const charts = buildEmptyCharts();
      const regIdx = new Map(charts.registrationsByDay.map((d, i) => [d.date, i]));
      const enrIdx = new Map(charts.enrollmentsByDay.map((d, i) => [d.date, i]));
      const revIdx = new Map(charts.revenueByDay.map((d, i) => [d.date, i]));
      const aiIdx = new Map(charts.aiEventsByDay.map((d, i) => [d.date, i]));

      for (const u of users) {
        const idx = regIdx.get(isoDateKey(u.createdAt));
        if (idx !== undefined) charts.registrationsByDay[idx]!.count += 1;
      }
      for (const e of enrollments) {
        const idx = enrIdx.get(isoDateKey(e.enrolledAt));
        if (idx !== undefined) charts.enrollmentsByDay[idx]!.count += 1;
      }
      for (const a of aiInteractions) {
        const idx = aiIdx.get(isoDateKey(a.createdAt));
        if (idx !== undefined) charts.aiEventsByDay[idx]!.count += 1;
      }

      for (const p of payments) {
        if (p.provider === "sandbox") sandboxPaymentsCount += 1;
        if (isPaymentSettledStatus(p.status)) {
          succeededRevenueByCurrency[p.currency] =
            (succeededRevenueByCurrency[p.currency] ?? 0) + p.grossAmount;
          if (p.createdAt >= thirtyDaysAgo) {
            monthlyRevenueByCurrency[p.currency] =
              (monthlyRevenueByCurrency[p.currency] ?? 0) + p.grossAmount;
          }
          if (p.provider !== "sandbox") {
            liveSucceededRevenueByCurrency[p.currency] =
              (liveSucceededRevenueByCurrency[p.currency] ?? 0) + p.grossAmount;
          }
          const rIdx = revIdx.get(isoDateKey(p.createdAt));
          if (rIdx !== undefined) {
            if (p.currency === "USD") charts.revenueByDay[rIdx]!.amountUsd += p.grossAmount;
            else charts.revenueByDay[rIdx]!.amountInr += p.grossAmount;
          }
        } else if (p.status === "partially_refunded") {
          const remaining = Math.max(0, p.grossAmount - (p.refundedAmount ?? 0));
          succeededRevenueByCurrency[p.currency] =
            (succeededRevenueByCurrency[p.currency] ?? 0) + remaining;
          refundedRevenueByCurrency[p.currency] =
            (refundedRevenueByCurrency[p.currency] ?? 0) + (p.refundedAmount ?? 0);
        } else if (p.status === "pending" || p.status === "authorized") {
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
        .map((u) => {
          const normRole = normalizeAdminRole(u.adminRole);
          return {
            id: u.id,
            fullName: u.fullName,
            email: u.email,
            roleLabel:
              normRole === "super_admin"
                ? "Super Admin"
                : normRole === "admin"
                  ? "Admin"
                  : u.capabilities.teacher
                    ? "Teacher"
                    : "Student",
            createdAt: u.createdAt.toISOString(),
          };
        });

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

      const activeSessionsCount =
        this.authRepo instanceof InMemoryAuthRepository
          ? [...this.authRepo.sessions.values()].filter(
              (s) => s.revokedAt === null && s.expiresAt > new Date(),
            ).length
          : 0;

      return {
        users: {
          total: users.length,
          students: users.filter(
            (u) => !u.capabilities.teacher && normalizeAdminRole(u.adminRole) === "none",
          ).length,
          teachers: users.filter((u) => u.capabilities.teacher).length,
          pendingTeacherApps: apps.filter(
            (a) => a.status === "submitted" || a.status === "under_review",
          ).length,
          suspended: users.filter((u) => u.status === "suspended").length,
          admins: users.filter((u) => normalizeAdminRole(u.adminRole) === "admin").length,
          superAdmins: users.filter((u) => normalizeAdminRole(u.adminRole) === "super_admin")
            .length,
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
          monthlyRevenueByCurrency,
          liveSucceededRevenueByCurrency,
          pendingRevenueByCurrency,
          refundedRevenueByCurrency,
          sandboxPaymentsCount,
        },
        ai: {
          totalEvents: aiInteractions.length,
          eventsToday: aiInteractions.filter((i) => i.createdAt >= dayAgo).length,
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
        charts,
        security: {
          failedLogins24h: auditLogs.items.filter(
            (l) =>
              (l.action === "auth.login_failed" || l.action === "auth.mfa_failed") &&
              new Date(l.createdAt) >= dayAgo,
          ).length,
          unauthorizedAttempts24h: auditLogs.items.filter(
            (l) => l.action.startsWith("security.unauthorized_") && new Date(l.createdAt) >= dayAgo,
          ).length,
          activeSessionsCount,
          mfaAdminsCount: users.filter(
            (u) => normalizeAdminRole(u.adminRole) !== "none" && Boolean(u.mfaEnabled),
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
      superAdminUsers,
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
      monthlyPaymentAgg,
      aiDocsCount,
      aiEventsTodayCount,
      aiDistinctUsers,
      aiCostAgg,
      openContacts,
      newInquiries,
      failedLogins24h,
      unauthorized24h,
      activeSessionsCount,
      mfaAdminsCount,
      regSeriesDocs,
      enrSeriesDocs,
      revSeriesDocs,
      aiSeriesDocs,
    ] = await Promise.all([
      UserModel.countDocuments({}),
      UserModel.countDocuments({ adminRole: "none", "capabilities.teacher": false }),
      UserModel.countDocuments({ "capabilities.teacher": true }),
      TeacherApplicationModel.countDocuments({ status: { $in: ["submitted", "under_review"] } }),
      UserModel.countDocuments({ status: "suspended" }),
      UserModel.countDocuments({ adminRole: "admin" }),
      UserModel.countDocuments({ adminRole: { $in: ["super_admin", "owner"] } }),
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
      PaymentModel.aggregate<{
        _id: { currency: string };
        totalAmount: number;
      }>([
        {
          $match: {
            status: { $in: ["captured", "paid", "partially_refunded"] },
            createdAt: { $gte: thirtyDaysAgo },
          },
        },
        { $group: { _id: { currency: "$currency" }, totalAmount: { $sum: "$grossAmount" } } },
      ]),
      AiInteractionModel.countDocuments({}),
      AiInteractionModel.countDocuments({ createdAt: { $gte: dayAgo } }),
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
      SessionModel.countDocuments({ revokedAt: null, expiresAt: { $gt: new Date() } }),
      UserModel.countDocuments({
        adminRole: { $in: ["admin", "super_admin", "owner"] },
        mfaEnabled: true,
      }),
      UserModel.find({ createdAt: { $gte: rangeStart } })
        .select("createdAt")
        .lean(),
      EnrollmentModel.find({ enrolledAt: { $gte: rangeStart } })
        .select("enrolledAt")
        .lean(),
      PaymentModel.find({
        status: { $in: ["captured", "paid", "partially_refunded"] },
        createdAt: { $gte: rangeStart },
      })
        .select("grossAmount currency createdAt")
        .lean(),
      AiInteractionModel.find({ createdAt: { $gte: rangeStart } })
        .select("createdAt")
        .lean(),
    ]);

    const succeededRevenueByCurrency: Record<string, number> = {};
    const monthlyRevenueByCurrency: Record<string, number> = {};
    const liveSucceededRevenueByCurrency: Record<string, number> = {};
    const pendingRevenueByCurrency: Record<string, number> = {};
    const refundedRevenueByCurrency: Record<string, number> = {};
    let sandboxPaymentsCount = 0;

    for (const row of paymentAgg) {
      const { currency, status, isSandbox } = row._id;
      if (isSandbox) sandboxPaymentsCount += row.count;
      if (status === "captured" || status === "paid" || status === "partially_refunded") {
        succeededRevenueByCurrency[currency] =
          (succeededRevenueByCurrency[currency] ?? 0) + row.totalAmount;
        if (!isSandbox) {
          liveSucceededRevenueByCurrency[currency] =
            (liveSucceededRevenueByCurrency[currency] ?? 0) + row.totalAmount;
        }
      } else if (status === "pending" || status === "authorized") {
        pendingRevenueByCurrency[currency] =
          (pendingRevenueByCurrency[currency] ?? 0) + row.totalAmount;
      } else if (status === "refunded") {
        refundedRevenueByCurrency[currency] =
          (refundedRevenueByCurrency[currency] ?? 0) + row.totalAmount;
      }
    }
    for (const row of monthlyPaymentAgg) {
      monthlyRevenueByCurrency[row._id.currency] = row.totalAmount;
    }

    const charts = buildEmptyCharts();
    const regIdx = new Map(charts.registrationsByDay.map((d, i) => [d.date, i]));
    const enrIdx = new Map(charts.enrollmentsByDay.map((d, i) => [d.date, i]));
    const revIdx = new Map(charts.revenueByDay.map((d, i) => [d.date, i]));
    const aiIdx = new Map(charts.aiEventsByDay.map((d, i) => [d.date, i]));

    for (const d of regSeriesDocs) {
      const idx = regIdx.get(isoDateKey(d.createdAt));
      if (idx !== undefined) charts.registrationsByDay[idx]!.count += 1;
    }
    for (const d of enrSeriesDocs) {
      const idx = enrIdx.get(isoDateKey(d.enrolledAt));
      if (idx !== undefined) charts.enrollmentsByDay[idx]!.count += 1;
    }
    for (const d of revSeriesDocs) {
      const idx = revIdx.get(isoDateKey(d.createdAt));
      if (idx !== undefined) {
        if (d.currency === "USD") charts.revenueByDay[idx]!.amountUsd += d.grossAmount;
        else charts.revenueByDay[idx]!.amountInr += d.grossAmount;
      }
    }
    for (const d of aiSeriesDocs) {
      const idx = aiIdx.get(isoDateKey(d.createdAt));
      if (idx !== undefined) charts.aiEventsByDay[idx]!.count += 1;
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
        superAdmins: superAdminUsers,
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
        monthlyRevenueByCurrency,
        liveSucceededRevenueByCurrency,
        pendingRevenueByCurrency,
        refundedRevenueByCurrency,
        sandboxPaymentsCount,
      },
      ai: {
        totalEvents: aiDocsCount,
        eventsToday: aiEventsTodayCount,
        activeUsers: aiDistinctUsers.length,
        estimatedCostUsd: Number((aiCostAgg[0]?.totalCost ?? 0).toFixed(4)),
      },
      support: {
        openContactSubmissions: openContacts,
        newInstitutionalInquiries: newInquiries,
      },
      activity: {
        recentRegistrations: recentUserDocs.map((u) => {
          const normRole = normalizeAdminRole(u.adminRole);
          return {
            id: u._id.toString(),
            fullName: u.fullName,
            email: u.email,
            roleLabel:
              normRole === "super_admin"
                ? "Super Admin"
                : normRole === "admin"
                  ? "Admin"
                  : u.capabilities.teacher
                    ? "Teacher"
                    : "Student",
            createdAt: u.createdAt.toISOString(),
          };
        }),
        recentEnrollments: recentEnrollmentDocs.map((e) => ({
          id: e._id.toString(),
          userName: e.userId?.fullName ?? "Learner",
          userEmail: e.userId?.email ?? "",
          courseTitle: e.courseId?.title ?? "Course",
          status: e.status,
          enrolledAt: e.enrolledAt.toISOString(),
        })),
      },
      charts,
      security: {
        failedLogins24h,
        unauthorizedAttempts24h: unauthorized24h,
        activeSessionsCount,
        mfaAdminsCount,
        recentAuditLogs: auditLogs.items,
      },
    };
  }
}
