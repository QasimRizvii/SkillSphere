import {
  adminCoursesQuerySchema,
  broadcastNotificationSchema,
  createContactSubmissionSchema,
  createCourseSchema,
  ownerAuditLogsQuerySchema,
  ownerCourseActionSchema,
  ownerUsersQuerySchema,
  updateCertificateStatusSchema,
  updateContactSubmissionSchema,
  updateCourseCurriculumSchema,
  updateCourseSchema,
  updateInstitutionalInquirySchema,
  updatePlatformCmsSchema,
  updatePlatformSettingsSchema,
  updateUserEnrollmentStatusSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  upsertAssessmentSchema,
} from "@skillsphere/validation";
import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse.js";
import { AppError } from "../../utils/appError.js";
import type { OwnerService } from "./owner.service.js";

export class OwnerController {
  constructor(private readonly ownerService: OwnerService) {}

  public getPublicConfig = async (_req: Request, res: Response): Promise<void> => {
    const config = await this.ownerService.getPublicPlatformConfig();
    sendSuccess(res, {
      statusCode: 200,
      message: "Platform configuration retrieved",
      data: config,
    });
  };

  public submitContact = async (req: Request, res: Response): Promise<void> => {
    const input = createContactSubmissionSchema.parse(req.body);
    const submission = await this.ownerService.submitContact(input, {
      ipAddress: req.ip ?? undefined,
      userAgent: req.header("user-agent") ?? undefined,
    });
    sendSuccess(res, {
      statusCode: 201,
      message: "Your message has been received by the SkillSphere team.",
      data: { submission },
    });
  };

  public getOverview = async (_req: Request, res: Response): Promise<void> => {
    const overview = await this.ownerService.getOverview();
    sendSuccess(res, {
      statusCode: 200,
      message: "Owner analytics overview retrieved",
      data: { overview },
    });
  };

  public listCourses = async (req: Request, res: Response): Promise<void> => {
    const query = adminCoursesQuerySchema.parse(req.query);
    const result = await this.ownerService.listCourses(query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Owner courses retrieved",
      data: result,
    });
  };

  public getCourseDetail = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const course = await this.ownerService.getCourseDetail(courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course details retrieved",
      data: { course },
    });
  };

  public createCourse = async (req: Request, res: Response): Promise<void> => {
    const input = createCourseSchema.parse(req.body);
    const course = await this.ownerService.createCourseDirect(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Course draft created via Owner Studio",
      data: { course },
    });
  };

  public updateCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const input = updateCourseSchema.parse(req.body);
    const course = await this.ownerService.updateCourseDirect(req.auth!.userId, courseId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course details updated",
      data: { course },
    });
  };

  public updateCurriculum = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const input = updateCourseCurriculumSchema.parse(req.body);
    const course = await this.ownerService.updateCurriculumDirect(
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
    const course = await this.ownerService.uploadThumbnailDirect(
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

  public uploadLessonMedia = async (req: Request, res: Response): Promise<void> => {
    if (!req.file) throw new AppError("Lesson media file is required", 400, "FILE_REQUIRED");
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    const course = await this.ownerService.uploadLessonMediaDirect(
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
    const assessment = await this.ownerService.getAssessmentDirect(courseId, lessonId);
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
    const assessment = await this.ownerService.upsertAssessmentDirect(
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

  public publishCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const course = await this.ownerService.publishCourseDirect(req.auth!.userId, courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course published immediately",
      data: { course },
    });
  };

  public unpublishCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const body = ownerCourseActionSchema.parse(req.body ?? {});
    const course = await this.ownerService.unpublishCourseDirect(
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
    const body = ownerCourseActionSchema.parse(req.body ?? {});
    const course = await this.ownerService.archiveCourseDirect(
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
    const body = ownerCourseActionSchema.parse(req.body ?? {});
    const course = await this.ownerService.restoreCourseToDraftDirect(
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
    await this.ownerService.deleteCourseDirect(req.auth!.userId, courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course deleted permanently",
      data: { deleted: true },
    });
  };

  public listUsers = async (req: Request, res: Response): Promise<void> => {
    const query = ownerUsersQuerySchema.parse(req.query);
    const result = await this.ownerService.listUsers(query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Users retrieved",
      data: result,
    });
  };

  public getUserDetail = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    const detail = await this.ownerService.getUserDetail(userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "User profile details retrieved",
      data: detail,
    });
  };

  public updateUserStatus = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    const input = updateUserStatusSchema.parse(req.body);
    const detail = await this.ownerService.updateUserStatus(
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
    const detail = await this.ownerService.updateUserRole(req.auth!.userId, userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "User role updated",
      data: detail,
    });
  };

  public revokeUserSession = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    const sessionId = String(req.params.sessionId ?? "").trim();
    const detail = await this.ownerService.revokeUserSessionDirect(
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
    const detail = await this.ownerService.revokeAllUserSessionsDirect(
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
    const detail = await this.ownerService.updateUserEnrollmentStatusDirect(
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

  public broadcastNotification = async (req: Request, res: Response): Promise<void> => {
    const input = broadcastNotificationSchema.parse(req.body);
    const broadcast = await this.ownerService.broadcastNotification(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: `Broadcast sent to ${broadcast.recipientsCount} active recipient(s)`,
      data: { broadcast },
    });
  };

  public listRecentBroadcasts = async (_req: Request, res: Response): Promise<void> => {
    const broadcasts = await this.ownerService.listRecentBroadcasts();
    sendSuccess(res, {
      statusCode: 200,
      message: "Recent broadcasts retrieved",
      data: { broadcasts },
    });
  };

  public listCertificates = async (req: Request, res: Response): Promise<void> => {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const certificates = await this.ownerService.listCertificates(q);
    sendSuccess(res, {
      statusCode: 200,
      message: "Certificates retrieved",
      data: { certificates },
    });
  };

  public updateCertificateStatus = async (req: Request, res: Response): Promise<void> => {
    const certificateNumber = String(req.params.certificateNumber ?? "").trim();
    const input = updateCertificateStatusSchema.parse(req.body);
    const certificate = await this.ownerService.updateCertificateStatus(
      req.auth!.userId,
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
    const submissions = await this.ownerService.listContactSubmissions();
    sendSuccess(res, {
      statusCode: 200,
      message: "Contact submissions retrieved",
      data: { submissions },
    });
  };

  public updateContactSubmission = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id ?? "").trim();
    const input = updateContactSubmissionSchema.parse(req.body);
    const submission = await this.ownerService.updateContactSubmission(req.auth!.userId, id, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Support ticket updated",
      data: { submission },
    });
  };

  public listInstitutionalInquiries = async (_req: Request, res: Response): Promise<void> => {
    const inquiries = await this.ownerService.listInstitutionalInquiries();
    sendSuccess(res, {
      statusCode: 200,
      message: "Institutional inquiries retrieved",
      data: { inquiries },
    });
  };

  public updateInstitutionalInquiry = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id ?? "").trim();
    const input = updateInstitutionalInquirySchema.parse(req.body);
    const inquiry = await this.ownerService.updateInstitutionalInquiry(req.auth!.userId, id, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Institutional inquiry updated",
      data: { inquiry },
    });
  };

  public getCmsState = async (_req: Request, res: Response): Promise<void> => {
    const cms = await this.ownerService.getCmsState();
    sendSuccess(res, {
      statusCode: 200,
      message: "CMS state retrieved",
      data: { cms },
    });
  };

  public updateCmsDraft = async (req: Request, res: Response): Promise<void> => {
    const input = updatePlatformCmsSchema.parse(req.body);
    const cms = await this.ownerService.updateCmsDraft(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "CMS draft saved",
      data: { cms },
    });
  };

  public publishCms = async (req: Request, res: Response): Promise<void> => {
    const cms = await this.ownerService.publishCms(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "CMS content published live",
      data: { cms },
    });
  };

  public getSettings = async (_req: Request, res: Response): Promise<void> => {
    const settings = await this.ownerService.getSettings();
    sendSuccess(res, {
      statusCode: 200,
      message: "Platform settings retrieved",
      data: { settings },
    });
  };

  public updateSettings = async (req: Request, res: Response): Promise<void> => {
    const input = updatePlatformSettingsSchema.parse(req.body);
    const settings = await this.ownerService.updateSettings(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Platform settings updated",
      data: { settings },
    });
  };

  public listAuditLogs = async (req: Request, res: Response): Promise<void> => {
    const query = ownerAuditLogsQuerySchema.parse(req.query);
    const result = await this.ownerService.listAuditLogs(query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Audit logs retrieved",
      data: result,
    });
  };
}
