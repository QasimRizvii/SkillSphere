import type { FeatureFlagKey } from "@skillsphere/shared-types";
import {
  adminAuditLogsQuerySchema,
  adminCourseActionSchema,
  adminCoursesQuerySchema,
  adminOverviewQuerySchema,
  adminUsersQuerySchema,
  broadcastNotificationSchema,
  createAdminAccountSchema,
  createContactSubmissionSchema,
  createCouponSchema,
  createCourseSchema,
  createMarketingCampaignSchema,
  updateCertificateStatusSchema,
  updateContactSubmissionSchema,
  updateCouponSchema,
  updateCourseCurriculumSchema,
  updateCourseDiscountSchema,
  updateCourseSchema,
  updateFeatureFlagSchema,
  updateInstitutionalInquirySchema,
  updateMarketingCampaignSchema,
  updatePlatformCmsSchema,
  updatePlatformSettingsSchema,
  updateTeacherCommissionSchema,
  updateUserAiQuotaSchema,
  updateUserEnrollmentStatusSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  upsertAssessmentSchema,
  upsertAssignmentSchema,
} from "@skillsphere/validation";
import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse.js";
import { AppError } from "../../utils/appError.js";
import type { AdminService } from "./admin.service.js";

export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  public getPublicConfig = async (_req: Request, res: Response): Promise<void> => {
    const config = await this.adminService.getPublicPlatformConfig();
    sendSuccess(res, {
      statusCode: 200,
      message: "Platform configuration retrieved",
      data: config,
    });
  };

  public submitContact = async (req: Request, res: Response): Promise<void> => {
    const input = createContactSubmissionSchema.parse(req.body);
    const submission = await this.adminService.submitContact(input, {
      ipAddress: req.ip ?? undefined,
      userAgent: req.header("user-agent") ?? undefined,
    });
    sendSuccess(res, {
      statusCode: 201,
      message: "Your message has been received by the SkillSphere team.",
      data: { submission },
    });
  };

  public getOverview = async (req: Request, res: Response): Promise<void> => {
    const { rangeDays } = adminOverviewQuerySchema.parse(req.query);
    const overview = await this.adminService.getOverview(rangeDays);
    sendSuccess(res, {
      statusCode: 200,
      message: "Admin analytics overview retrieved",
      data: { overview },
    });
  };

  public listCourses = async (req: Request, res: Response): Promise<void> => {
    const query = adminCoursesQuerySchema.parse(req.query);
    const result = await this.adminService.listCourses(query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Admin courses retrieved",
      data: result,
    });
  };

  public getCourseDetail = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const course = await this.adminService.getCourseDetail(courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course details retrieved",
      data: { course },
    });
  };

  public createCourse = async (req: Request, res: Response): Promise<void> => {
    const input = createCourseSchema.parse(req.body);
    const course = await this.adminService.createCourseDirect(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Course draft created via Admin Studio",
      data: { course },
    });
  };

  public updateCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const input = updateCourseSchema.parse(req.body);
    const course = await this.adminService.updateCourseDirect(req.auth!.userId, courseId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course details updated",
      data: { course },
    });
  };

  public updateCourseDiscount = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const input = updateCourseDiscountSchema.parse(req.body);
    const course = await this.adminService.updateCourseDiscountDirect(
      req.auth!.userId,
      courseId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Course discount updated",
      data: { course },
    });
  };

  public updateCurriculum = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const input = updateCourseCurriculumSchema.parse(req.body);
    const course = await this.adminService.updateCurriculumDirect(
      req.auth!.userId,
      courseId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Course curriculum updated",
      data: { course },
    });
  };

  public uploadThumbnail = async (req: Request, res: Response): Promise<void> => {
    if (!req.file) throw new AppError("Thumbnail image is required", 400, "FILE_REQUIRED");
    const courseId = String(req.params.courseId ?? "").trim();
    const course = await this.adminService.uploadThumbnailDirect(
      req.auth!.userId,
      courseId,
      req.file,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Course thumbnail updated",
      data: { course },
    });
  };

  public getThumbnail = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const result = await this.adminService.getThumbnailDirect(courseId);
    res.setHeader("Content-Type", result.mimeType);
    res.setHeader("Cache-Control", "private, max-age=60");
    res.status(200).send(result.buffer);
  };

  public removeThumbnail = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const course = await this.adminService.removeThumbnailDirect(req.auth!.userId, courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course thumbnail removed",
      data: { course },
    });
  };

  public uploadLessonMedia = async (req: Request, res: Response): Promise<void> => {
    if (!req.file) throw new AppError("Lesson media file is required", 400, "FILE_REQUIRED");
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    const course = await this.adminService.uploadLessonMediaDirect(
      req.auth!.userId,
      courseId,
      lessonId,
      req.file,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Lesson media uploaded",
      data: { course },
    });
  };

  public getAssessment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    const assessment = await this.adminService.getAssessmentDirect(courseId, lessonId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Lesson quiz retrieved",
      data: { assessment },
    });
  };

  public upsertAssessment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    const input = upsertAssessmentSchema.parse(req.body);
    const assessment = await this.adminService.upsertAssessmentDirect(
      req.auth!.userId,
      courseId,
      lessonId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Lesson quiz saved",
      data: { assessment },
    });
  };

  public getAssignment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    const assignment = await this.adminService.getAssignmentDirect(courseId, lessonId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Lesson assignment retrieved",
      data: { assignment },
    });
  };

  public upsertAssignment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    const input = upsertAssignmentSchema.parse(req.body);
    const assignment = await this.adminService.upsertAssignmentDirect(
      req.auth!.userId,
      courseId,
      lessonId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Lesson assignment saved",
      data: { assignment },
    });
  };

  public publishCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const course = await this.adminService.publishCourseDirect(req.auth!.userId, courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course published immediately",
      data: { course },
    });
  };

  public unpublishCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const body = adminCourseActionSchema.parse(req.body ?? {});
    const course = await this.adminService.unpublishCourseDirect(
      req.auth!.userId,
      courseId,
      body.notes,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Course moved to draft",
      data: { course },
    });
  };

  public archiveCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const body = adminCourseActionSchema.parse(req.body ?? {});
    const course = await this.adminService.archiveCourseDirect(
      req.auth!.userId,
      courseId,
      body.notes,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Course archived",
      data: { course },
    });
  };

  public restoreCourseToDraft = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const body = adminCourseActionSchema.parse(req.body ?? {});
    const course = await this.adminService.restoreCourseToDraftDirect(
      req.auth!.userId,
      courseId,
      body.notes,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Course restored to draft",
      data: { course },
    });
  };

  public deleteCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    await this.adminService.deleteCourseDirect(req.auth!.userId, courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course deleted permanently",
      data: { deleted: true },
    });
  };

  public listUsers = async (req: Request, res: Response): Promise<void> => {
    const query = adminUsersQuerySchema.parse(req.query);
    const result = await this.adminService.listUsers(query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Users retrieved",
      data: result,
    });
  };

  public getUserDetail = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    const detail = await this.adminService.getUserDetail(userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "User profile details retrieved",
      data: detail,
    });
  };

  public updateUserStatus = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    const input = updateUserStatusSchema.parse(req.body);
    const detail = await this.adminService.updateUserStatus(
      req.auth!.userId,
      req.auth!.adminRole,
      userId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: `Account status updated to ${input.status}`,
      data: detail,
    });
  };

  public updateUserRole = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    const input = updateUserRoleSchema.parse(req.body);
    const detail = await this.adminService.updateUserRole(
      req.auth!.userId,
      req.auth!.adminRole,
      userId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "User role and permissions updated",
      data: detail,
    });
  };

  public createAdminAccount = async (req: Request, res: Response): Promise<void> => {
    const input = createAdminAccountSchema.parse(req.body);
    const detail = await this.adminService.createAdminAccount(
      req.auth!.userId,
      req.auth!.adminRole,
      input,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Administrator account created",
      data: detail,
    });
  };

  public updateUserAiQuota = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    const input = updateUserAiQuotaSchema.parse(req.body);
    const detail = await this.adminService.updateUserAiQuotaDirect(
      req.auth!.userId,
      req.auth!.adminRole,
      userId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "User daily AI quota override updated",
      data: detail,
    });
  };

  public deleteUserAccount = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    await this.adminService.deleteUserAccountDirect(req.auth!.userId, req.auth!.adminRole, userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "User account deleted",
      data: { deleted: true },
    });
  };

  public revokeUserSession = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    const sessionId = String(req.params.sessionId ?? "").trim();
    const detail = await this.adminService.revokeUserSessionDirect(
      req.auth!.userId,
      req.auth!.adminRole,
      userId,
      sessionId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "User session revoked",
      data: detail,
    });
  };

  public revokeAllUserSessions = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    const detail = await this.adminService.revokeAllUserSessionsDirect(
      req.auth!.userId,
      req.auth!.adminRole,
      userId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "All active user sessions revoked",
      data: detail,
    });
  };

  public updateUserEnrollmentStatus = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    const enrollmentId = String(req.params.enrollmentId ?? "").trim();
    const input = updateUserEnrollmentStatusSchema.parse(req.body);
    const detail = await this.adminService.updateUserEnrollmentStatusDirect(
      req.auth!.userId,
      req.auth!.adminRole,
      userId,
      enrollmentId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: `Enrollment ${input.status}`,
      data: detail,
    });
  };

  public listTeachersDirectory = async (_req: Request, res: Response): Promise<void> => {
    const teachers = await this.adminService.listTeachersDirectory();
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher directory retrieved",
      data: { teachers },
    });
  };

  public updateTeacherCommission = async (req: Request, res: Response): Promise<void> => {
    const profileId = String(req.params.profileId ?? "").trim();
    const input = updateTeacherCommissionSchema.parse(req.body);
    const teachers = await this.adminService.updateTeacherCommission(
      req.auth!.userId,
      req.auth!.adminRole,
      profileId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher revenue share updated",
      data: { teachers },
    });
  };

  public listFeatureFlags = async (_req: Request, res: Response): Promise<void> => {
    const flags = await this.adminService.listFeatureFlags();
    sendSuccess(res, {
      statusCode: 200,
      message: "Feature flags retrieved",
      data: { flags },
    });
  };

  public updateFeatureFlag = async (req: Request, res: Response): Promise<void> => {
    const key = String(req.params.key ?? "").trim() as FeatureFlagKey;
    const input = updateFeatureFlagSchema.parse(req.body);
    const flag = await this.adminService.updateFeatureFlag(
      req.auth!.userId,
      req.auth!.adminRole,
      key,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Feature flag updated",
      data: { flag },
    });
  };

  public getAiOverview = async (_req: Request, res: Response): Promise<void> => {
    const aiOverview = await this.adminService.getAiOverview();
    sendSuccess(res, {
      statusCode: 200,
      message: "AI usage & cost overview retrieved",
      data: { aiOverview },
    });
  };

  public listCoupons = async (_req: Request, res: Response): Promise<void> => {
    const coupons = await this.adminService.listCoupons();
    sendSuccess(res, {
      statusCode: 200,
      message: "Coupons retrieved",
      data: { coupons },
    });
  };

  public createCoupon = async (req: Request, res: Response): Promise<void> => {
    const input = createCouponSchema.parse(req.body);
    const coupon = await this.adminService.createCoupon(
      req.auth!.userId,
      req.auth!.adminRole,
      input,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Coupon created",
      data: { coupon },
    });
  };

  public updateCoupon = async (req: Request, res: Response): Promise<void> => {
    const couponId = String(req.params.couponId ?? "").trim();
    const input = updateCouponSchema.parse(req.body);
    const coupon = await this.adminService.updateCoupon(
      req.auth!.userId,
      req.auth!.adminRole,
      couponId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Coupon updated",
      data: { coupon },
    });
  };

  public deleteCoupon = async (req: Request, res: Response): Promise<void> => {
    const couponId = String(req.params.couponId ?? "").trim();
    await this.adminService.deleteCoupon(req.auth!.userId, req.auth!.adminRole, couponId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Coupon deleted",
      data: { deleted: true },
    });
  };

  public listMarketingCampaigns = async (_req: Request, res: Response): Promise<void> => {
    const campaigns = await this.adminService.listMarketingCampaigns();
    sendSuccess(res, {
      statusCode: 200,
      message: "Marketing campaigns retrieved",
      data: { campaigns },
    });
  };

  public createMarketingCampaign = async (req: Request, res: Response): Promise<void> => {
    const input = createMarketingCampaignSchema.parse(req.body);
    const campaign = await this.adminService.createMarketingCampaign(
      req.auth!.userId,
      req.auth!.adminRole,
      input,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Marketing campaign created",
      data: { campaign },
    });
  };

  public updateMarketingCampaign = async (req: Request, res: Response): Promise<void> => {
    const campaignId = String(req.params.campaignId ?? "").trim();
    const input = updateMarketingCampaignSchema.parse(req.body);
    const campaign = await this.adminService.updateMarketingCampaign(
      req.auth!.userId,
      req.auth!.adminRole,
      campaignId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Marketing campaign updated",
      data: { campaign },
    });
  };

  public deleteMarketingCampaign = async (req: Request, res: Response): Promise<void> => {
    const campaignId = String(req.params.campaignId ?? "").trim();
    await this.adminService.deleteMarketingCampaign(
      req.auth!.userId,
      req.auth!.adminRole,
      campaignId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Marketing campaign deleted",
      data: { deleted: true },
    });
  };

  public broadcastNotification = async (req: Request, res: Response): Promise<void> => {
    const input = broadcastNotificationSchema.parse(req.body);
    const notification = await this.adminService.broadcastNotification(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: `Broadcast sent to ${notification.recipientsCount} active recipient(s)`,
      data: { notification, broadcast: notification },
    });
  };

  public listRecentBroadcasts = async (_req: Request, res: Response): Promise<void> => {
    const notifications = await this.adminService.listRecentBroadcasts();
    sendSuccess(res, {
      statusCode: 200,
      message: "Recent broadcasts retrieved",
      data: { notifications, broadcasts: notifications },
    });
  };

  public listCertificates = async (req: Request, res: Response): Promise<void> => {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const certificates = await this.adminService.listCertificates(q);
    sendSuccess(res, {
      statusCode: 200,
      message: "Certificates retrieved",
      data: { certificates },
    });
  };

  public updateCertificateStatus = async (req: Request, res: Response): Promise<void> => {
    const certificateNumber = String(req.params.certificateNumber ?? "").trim();
    const input = updateCertificateStatusSchema.parse(req.body);
    const certificate = await this.adminService.updateCertificateStatus(
      req.auth!.userId,
      req.auth!.adminRole,
      certificateNumber,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: input.isValid ? "Certificate restored" : "Certificate revoked",
      data: { certificate },
    });
  };

  public listContactSubmissions = async (_req: Request, res: Response): Promise<void> => {
    const submissions = await this.adminService.listContactSubmissions();
    sendSuccess(res, {
      statusCode: 200,
      message: "Contact submissions retrieved",
      data: { submissions },
    });
  };

  public updateContactSubmission = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id ?? "").trim();
    const input = updateContactSubmissionSchema.parse(req.body);
    const submission = await this.adminService.updateContactSubmission(req.auth!.userId, id, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Support ticket updated",
      data: { submission },
    });
  };

  public listInstitutionalInquiries = async (_req: Request, res: Response): Promise<void> => {
    const inquiries = await this.adminService.listInstitutionalInquiries();
    sendSuccess(res, {
      statusCode: 200,
      message: "Institutional inquiries retrieved",
      data: { inquiries },
    });
  };

  public updateInstitutionalInquiry = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id ?? "").trim();
    const input = updateInstitutionalInquirySchema.parse(req.body);
    const inquiry = await this.adminService.updateInstitutionalInquiry(req.auth!.userId, id, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Institutional inquiry updated",
      data: { inquiry },
    });
  };

  public getCmsState = async (_req: Request, res: Response): Promise<void> => {
    const cms = await this.adminService.getCmsState();
    sendSuccess(res, {
      statusCode: 200,
      message: "CMS state retrieved",
      data: { cms },
    });
  };

  public updateCmsDraft = async (req: Request, res: Response): Promise<void> => {
    const input = updatePlatformCmsSchema.parse(req.body);
    const cms = await this.adminService.updateCmsDraft(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "CMS draft saved",
      data: { cms },
    });
  };

  public publishCms = async (req: Request, res: Response): Promise<void> => {
    const cms = await this.adminService.publishCms(req.auth!.userId, req.auth!.adminRole);
    sendSuccess(res, {
      statusCode: 200,
      message: "CMS content published live",
      data: { cms },
    });
  };

  public getSettings = async (_req: Request, res: Response): Promise<void> => {
    const settings = await this.adminService.getSettings();
    sendSuccess(res, {
      statusCode: 200,
      message: "Platform settings retrieved",
      data: { settings },
    });
  };

  public updateSettings = async (req: Request, res: Response): Promise<void> => {
    const input = updatePlatformSettingsSchema.parse(req.body);
    const settings = await this.adminService.updateSettings(
      req.auth!.userId,
      req.auth!.adminRole,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Platform settings updated",
      data: { settings },
    });
  };

  public listAuditLogs = async (req: Request, res: Response): Promise<void> => {
    const query = adminAuditLogsQuerySchema.parse(req.query);
    const result = await this.adminService.listAuditLogs(query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Audit logs retrieved",
      data: result,
    });
  };

  public getSystemHealth = async (_req: Request, res: Response): Promise<void> => {
    const system = await this.adminService.getSystemHealth();
    sendSuccess(res, {
      statusCode: 200,
      message: "System health telemetry retrieved",
      data: { system },
    });
  };
}
