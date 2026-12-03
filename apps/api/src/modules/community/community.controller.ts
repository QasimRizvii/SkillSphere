import {
  createAnnouncementSchema,
  createCommunityReportSchema,
  createConversationSchema,
  createDiscussionReplySchema,
  createDiscussionThreadSchema,
  createLiveSessionSchema,
  liveSessionListQuerySchema,
  resolveCommunityReportSchema,
  sendMessageSchema,
  updateLiveSessionSchema,
  updateLiveSessionStatusSchema,
  upsertCourseReviewSchema,
} from "@skillsphere/validation";
import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse.js";
import { AppError } from "../../utils/appError.js";
import type { CommunityService } from "./community.service.js";

export class CommunityController {
  constructor(private readonly communityService: CommunityService) {}

  public listLiveSessions = async (req: Request, res: Response): Promise<void> => {
    const query = liveSessionListQuerySchema.parse(req.query);
    const sessions = await this.communityService.listLiveSessions(query, req.auth?.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Live sessions retrieved",
      data: { sessions },
    });
  };

  public listTeacherLiveSessions = async (req: Request, res: Response): Promise<void> => {
    const sessions = await this.communityService.listTeacherLiveSessions(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher live sessions retrieved",
      data: { sessions },
    });
  };

  public createLiveSession = async (req: Request, res: Response): Promise<void> => {
    const input = createLiveSessionSchema.parse(req.body);
    const session = await this.communityService.createLiveSession(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Live session scheduled",
      data: { session },
    });
  };

  public updateLiveSession = async (req: Request, res: Response): Promise<void> => {
    const sessionId = String(req.params.sessionId ?? "").trim();
    if (!sessionId) throw new AppError("Session ID is required", 400, "VALIDATION_ERROR");
    const input = updateLiveSessionSchema.parse(req.body);
    const session = await this.communityService.updateLiveSession(
      req.auth!.userId,
      sessionId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Live session updated",
      data: { session },
    });
  };

  public updateLiveSessionStatus = async (req: Request, res: Response): Promise<void> => {
    const sessionId = String(req.params.sessionId ?? "").trim();
    if (!sessionId) throw new AppError("Session ID is required", 400, "VALIDATION_ERROR");
    const input = updateLiveSessionStatusSchema.parse(req.body);
    const session = await this.communityService.updateLiveSessionStatus(
      req.auth!.userId,
      sessionId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Live session status updated",
      data: { session },
    });
  };

  public registerForLiveSession = async (req: Request, res: Response): Promise<void> => {
    const sessionId = String(req.params.sessionId ?? "").trim();
    if (!sessionId) throw new AppError("Session ID is required", 400, "VALIDATION_ERROR");
    const registration = await this.communityService.registerForLiveSession(
      req.auth!.userId,
      sessionId,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Registered for live session",
      data: { registration },
    });
  };

  public cancelLiveRegistration = async (req: Request, res: Response): Promise<void> => {
    const sessionId = String(req.params.sessionId ?? "").trim();
    if (!sessionId) throw new AppError("Session ID is required", 400, "VALIDATION_ERROR");
    const registration = await this.communityService.cancelLiveRegistration(
      req.auth!.userId,
      sessionId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Live session registration cancelled",
      data: { registration },
    });
  };

  public joinLiveSession = async (req: Request, res: Response): Promise<void> => {
    const sessionId = String(req.params.sessionId ?? "").trim();
    if (!sessionId) throw new AppError("Session ID is required", 400, "VALIDATION_ERROR");
    const payload = await this.communityService.joinLiveSession(req.auth!.userId, sessionId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Authorized to join live session",
      data: payload,
    });
  };

  public getLiveSessionAttendance = async (req: Request, res: Response): Promise<void> => {
    const sessionId = String(req.params.sessionId ?? "").trim();
    if (!sessionId) throw new AppError("Session ID is required", 400, "VALIDATION_ERROR");
    const attendees = await this.communityService.getLiveSessionAttendance(
      req.auth!.userId,
      sessionId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Live session attendance retrieved",
      data: { attendees },
    });
  };

  public listConversations = async (req: Request, res: Response): Promise<void> => {
    const conversations = await this.communityService.listConversations(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Conversations retrieved",
      data: { conversations },
    });
  };

  public createOrOpenConversation = async (req: Request, res: Response): Promise<void> => {
    const input = createConversationSchema.parse(req.body);
    const result = await this.communityService.createOrOpenConversation(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Conversation opened",
      data: result,
    });
  };

  public getConversationMessages = async (req: Request, res: Response): Promise<void> => {
    const conversationId = String(req.params.conversationId ?? "").trim();
    if (!conversationId) {
      throw new AppError("Conversation ID is required", 400, "VALIDATION_ERROR");
    }
    const result = await this.communityService.getConversationMessages(
      req.auth!.userId,
      conversationId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Messages retrieved",
      data: result,
    });
  };

  public sendMessage = async (req: Request, res: Response): Promise<void> => {
    const conversationId = String(req.params.conversationId ?? "").trim();
    if (!conversationId) {
      throw new AppError("Conversation ID is required", 400, "VALIDATION_ERROR");
    }
    const input = sendMessageSchema.parse(req.body);
    const message = await this.communityService.sendMessage(
      req.auth!.userId,
      conversationId,
      input,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Message sent",
      data: { message },
    });
  };

  public markConversationRead = async (req: Request, res: Response): Promise<void> => {
    const conversationId = String(req.params.conversationId ?? "").trim();
    if (!conversationId) {
      throw new AppError("Conversation ID is required", 400, "VALIDATION_ERROR");
    }
    await this.communityService.markConversationRead(req.auth!.userId, conversationId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Conversation marked read",
      data: { conversationId },
    });
  };

  public listCourseDiscussions = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const threads = await this.communityService.listCourseDiscussions(req.auth!.userId, courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course discussions retrieved",
      data: { threads },
    });
  };

  public createCourseDiscussion = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const input = createDiscussionThreadSchema.parse(req.body);
    const thread = await this.communityService.createCourseDiscussion(
      req.auth!.userId,
      courseId,
      input,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Discussion thread created",
      data: { thread },
    });
  };

  public replyToDiscussion = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const threadId = String(req.params.threadId ?? "").trim();
    if (!courseId || !threadId) {
      throw new AppError("Course ID and thread ID are required", 400, "VALIDATION_ERROR");
    }
    const input = createDiscussionReplySchema.parse(req.body);
    const thread = await this.communityService.replyToDiscussion(
      req.auth!.userId,
      courseId,
      threadId,
      input,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Reply posted",
      data: { thread },
    });
  };

  public postCourseAnnouncement = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const input = createAnnouncementSchema.parse(req.body);
    const thread = await this.communityService.postCourseAnnouncement(
      req.auth!.userId,
      courseId,
      input,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Course announcement published",
      data: { thread },
    });
  };

  public listCourseReviews = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const payload = await this.communityService.listCourseReviews(courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course reviews retrieved",
      data: payload,
    });
  };

  public upsertCourseReview = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const input = upsertCourseReviewSchema.parse(req.body);
    const payload = await this.communityService.upsertCourseReview(
      req.auth!.userId,
      courseId,
      input,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Course review saved",
      data: payload,
    });
  };

  public listNotifications = async (req: Request, res: Response): Promise<void> => {
    const payload = await this.communityService.listNotifications(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Notifications retrieved",
      data: payload,
    });
  };

  public markNotificationRead = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id ?? "").trim();
    if (!id) throw new AppError("Notification ID is required", 400, "VALIDATION_ERROR");
    const notification = await this.communityService.markNotificationRead(req.auth!.userId, id);
    sendSuccess(res, {
      statusCode: 200,
      message: "Notification marked read",
      data: { notification },
    });
  };

  public markAllNotificationsRead = async (req: Request, res: Response): Promise<void> => {
    await this.communityService.markAllNotificationsRead(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "All notifications marked read",
      data: { ok: true },
    });
  };

  public createCommunityReport = async (req: Request, res: Response): Promise<void> => {
    const input = createCommunityReportSchema.parse(req.body);
    const report = await this.communityService.createCommunityReport(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Report submitted for moderation review",
      data: { report },
    });
  };

  public listCommunityReports = async (_req: Request, res: Response): Promise<void> => {
    const reports = await this.communityService.listCommunityReports();
    sendSuccess(res, {
      statusCode: 200,
      message: "Community reports retrieved",
      data: { reports },
    });
  };

  public resolveCommunityReport = async (req: Request, res: Response): Promise<void> => {
    const reportId = String(req.params.reportId ?? "").trim();
    if (!reportId) throw new AppError("Report ID is required", 400, "VALIDATION_ERROR");
    const input = resolveCommunityReportSchema.parse(req.body);
    const report = await this.communityService.resolveCommunityReport(
      req.auth!.userId,
      reportId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Community report updated",
      data: { report },
    });
  };
}
