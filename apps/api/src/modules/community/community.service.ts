import type {
  CommunityReportDto,
  ConversationDto,
  CourseReviewDto,
  CourseReviewSummaryDto,
  DirectMessageDto,
  DiscussionThreadDto,
  LiveAttendanceDto,
  LiveRegistrationDto,
  LiveSessionDto,
  LiveSessionJoinPayloadDto,
  NotificationDto,
} from "@skillsphere/shared-types";
import type {
  CreateAnnouncementInput,
  CreateCommunityReportInput,
  CreateConversationInput,
  CreateDiscussionReplyInput,
  CreateDiscussionThreadInput,
  CreateLiveSessionInput,
  LiveSessionListQuery,
  ResolveCommunityReportInput,
  SendMessageInput,
  UpdateLiveSessionInput,
  UpdateLiveSessionStatusInput,
  UpsertCourseReviewInput,
} from "@skillsphere/validation";
import type { LiveRoomProvider } from "../../integrations/liveVideo/liveRoomProvider.js";
import type { RealtimeEmitter } from "../../sockets/realtime.js";
import { AppError } from "../../utils/appError.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import type { ICourseRepository } from "../courses/course.repository.js";
import type { ILearningRepository } from "../learning/learning.repository.js";
import type { ICommunityRepository } from "./community.repository.js";

export class CommunityService {
  constructor(
    private readonly communityRepository: ICommunityRepository,
    private readonly authRepository: IAuthRepository,
    private readonly courseRepository: ICourseRepository,
    private readonly learningRepository: ILearningRepository,
    private readonly liveRoomProvider: LiveRoomProvider,
    private readonly realtime: RealtimeEmitter,
  ) {}

  private async dispatchNotifications(
    items: Array<{
      userId: string;
      type:
        | "live_session_scheduled"
        | "live_session_starting"
        | "new_message"
        | "discussion_reply"
        | "announcement"
        | "moderation";
      title: string;
      body: string;
      link: string;
    }>,
  ): Promise<void> {
    const created = await this.communityRepository.createNotifications(items);
    for (const note of created) {
      this.realtime.emitToUser(note.userId, "notification:new", { notification: note });
    }
  }

  public async listLiveSessions(
    query: LiveSessionListQuery,
    viewerUserId?: string,
  ): Promise<LiveSessionDto[]> {
    const all = await this.communityRepository.listLiveSessions();
    let enrolledCourseIds = new Set<string>();
    if (viewerUserId) {
      const enrollments = await this.learningRepository.listUserEnrollments(viewerUserId);
      enrolledCourseIds = new Set(enrollments.map((e) => e.courseId));
    }

    const filtered = all.filter((session) => {
      if (query.status !== "all" && session.status !== query.status) return false;
      if (query.filter === "mine") {
        if (!viewerUserId) return false;
        const isTeacher = session.teacherId === viewerUserId;
        const isRegistered = session.attendees.some(
          (a) => a.userId === viewerUserId && a.status !== "cancelled",
        );
        return isTeacher || isRegistered;
      }
      if (query.filter === "public_free") {
        return session.accessMode === "public_free";
      }
      if (query.filter === "enrolled") {
        return session.courseId !== null && enrolledCourseIds.has(session.courseId);
      }
      return true;
    });

    return Promise.all(
      filtered.map((session) => this.communityRepository.enrichLiveSession(session, viewerUserId)),
    );
  }

  public async listTeacherLiveSessions(teacherId: string): Promise<LiveSessionDto[]> {
    const all = await this.communityRepository.listLiveSessions();
    const mine = all.filter((s) => s.teacherId === teacherId);
    return Promise.all(
      mine.map((session) => this.communityRepository.enrichLiveSession(session, teacherId)),
    );
  }

  public async createLiveSession(
    teacherId: string,
    input: CreateLiveSessionInput,
  ): Promise<LiveSessionDto> {
    let linkedCourseTitle: string | null = null;
    if (input.courseId) {
      const course = await this.courseRepository.findCourseById(input.courseId);
      if (!course) {
        throw new AppError("Linked course not found", 404, "COURSE_NOT_FOUND");
      }
      if (course.teacherId !== teacherId) {
        throw new AppError(
          "You can only schedule course live sessions for your own courses",
          403,
          "FORBIDDEN",
        );
      }
      linkedCourseTitle = course.title;
    }

    if (input.accessMode === "enrolled_only" && !input.courseId) {
      throw new AppError(
        "Enrolled-only live sessions must be linked to a course",
        400,
        "VALIDATION_ERROR",
      );
    }

    const room = await this.liveRoomProvider.createRoom({
      title: input.title,
      teacherId,
    });

    const created = await this.communityRepository.createLiveSession({
      teacherId,
      courseId: input.courseId ?? null,
      title: input.title,
      description: input.description,
      scheduledStartAt: new Date(input.scheduledStartAt),
      durationMinutes: input.durationMinutes,
      maxSeats: input.maxSeats,
      accessMode: input.accessMode,
      providerName: room.providerName,
      externalRoomId: room.externalRoomId,
      joinUrl: room.joinUrl,
    });

    if (input.courseId) {
      const enrollments = await this.learningRepository.listCourseEnrollments(input.courseId);
      await this.dispatchNotifications(
        enrollments
          .filter((e) => e.userId !== teacherId)
          .map((e) => ({
            userId: e.userId,
            type: "live_session_scheduled",
            title: `Live Class Scheduled: ${input.title}`,
            body: `${linkedCourseTitle ?? "Your course"} has a new live session scheduled.`,
            link: "/live-classes",
          })),
      );
    }

    return this.communityRepository.enrichLiveSession(created, teacherId);
  }

  public async updateLiveSession(
    teacherId: string,
    sessionId: string,
    input: UpdateLiveSessionInput,
  ): Promise<LiveSessionDto> {
    const existing = await this.communityRepository.findLiveSessionById(sessionId);
    if (!existing) {
      throw new AppError("Live session not found", 404, "LIVE_SESSION_NOT_FOUND");
    }
    if (existing.teacherId !== teacherId) {
      throw new AppError("You can only modify your own live sessions", 403, "FORBIDDEN");
    }

    const updated = await this.communityRepository.updateLiveSession(sessionId, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.scheduledStartAt !== undefined
        ? { scheduledStartAt: new Date(input.scheduledStartAt) }
        : {}),
      ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
      ...(input.maxSeats !== undefined ? { maxSeats: input.maxSeats } : {}),
      ...(input.accessMode !== undefined ? { accessMode: input.accessMode } : {}),
      ...(input.recordingUrl !== undefined ? { recordingUrl: input.recordingUrl } : {}),
    });

    return this.communityRepository.enrichLiveSession(updated!, teacherId);
  }

  public async updateLiveSessionStatus(
    teacherId: string,
    sessionId: string,
    input: UpdateLiveSessionStatusInput,
  ): Promise<LiveSessionDto> {
    const existing = await this.communityRepository.findLiveSessionById(sessionId);
    if (!existing) {
      throw new AppError("Live session not found", 404, "LIVE_SESSION_NOT_FOUND");
    }
    if (existing.teacherId !== teacherId) {
      throw new AppError("You can only update your own live sessions", 403, "FORBIDDEN");
    }

    const updated = await this.communityRepository.updateLiveSession(sessionId, {
      status: input.status,
      ...(input.recordingUrl !== undefined ? { recordingUrl: input.recordingUrl } : {}),
    });

    const dto = await this.communityRepository.enrichLiveSession(updated!, teacherId);
    this.realtime.emitToLiveSession(sessionId, "live:status_changed", {
      sessionId,
      status: input.status,
      session: dto,
    });

    if (input.status === "live") {
      const registeredLearners = existing.attendees
        .filter((a) => a.status !== "cancelled" && a.userId !== teacherId)
        .map((a) => ({
          userId: a.userId,
          type: "live_session_starting" as const,
          title: `Live Now: ${existing.title}`,
          body: "Your instructor has opened the live classroom.",
          link: "/live-classes",
        }));
      await this.dispatchNotifications(registeredLearners);
    }

    return dto;
  }

  public async registerForLiveSession(
    userId: string,
    sessionId: string,
  ): Promise<LiveRegistrationDto> {
    const session = await this.communityRepository.findLiveSessionById(sessionId);
    if (!session) {
      throw new AppError("Live session not found", 404, "LIVE_SESSION_NOT_FOUND");
    }
    if (session.status === "cancelled" || session.status === "ended") {
      throw new AppError("Registration is closed for this session", 400, "REGISTRATION_CLOSED");
    }

    if (session.accessMode === "enrolled_only") {
      if (!session.courseId) {
        throw new AppError("Course enrollment is required", 403, "NOT_ENROLLED");
      }
      const enrollment = await this.learningRepository.findEnrollment(userId, session.courseId);
      if (!enrollment && session.teacherId !== userId) {
        throw new AppError(
          "Enroll in the linked course before registering for this live session",
          403,
          "NOT_ENROLLED",
        );
      }
    }

    const existing = session.attendees.find((a) => a.userId === userId);
    if (existing && existing.status !== "cancelled") {
      return {
        sessionId: session.id,
        userId,
        status: existing.status,
        registeredAt: existing.registeredAt.toISOString(),
        joinedAt: existing.joinedAt ? existing.joinedAt.toISOString() : null,
      };
    }

    const activeCount = session.attendees.filter((a) => a.status !== "cancelled").length;
    if (activeCount >= session.maxSeats) {
      throw new AppError("This live session has reached seat capacity", 409, "SESSION_FULL");
    }

    const now = new Date();
    const nextAttendees = session.attendees.filter((a) => a.userId !== userId);
    nextAttendees.push({
      userId,
      registeredAt: now,
      joinedAt: null,
      leftAt: null,
      status: "registered",
    });

    await this.communityRepository.saveLiveAttendees(
      session.id,
      nextAttendees,
      nextAttendees.filter((a) => a.status !== "cancelled").length,
    );

    return {
      sessionId: session.id,
      userId,
      status: "registered",
      registeredAt: now.toISOString(),
      joinedAt: null,
    };
  }

  public async cancelLiveRegistration(
    userId: string,
    sessionId: string,
  ): Promise<LiveRegistrationDto> {
    const session = await this.communityRepository.findLiveSessionById(sessionId);
    if (!session) {
      throw new AppError("Live session not found", 404, "LIVE_SESSION_NOT_FOUND");
    }
    const existing = session.attendees.find((a) => a.userId === userId && a.status !== "cancelled");
    if (!existing) {
      throw new AppError("Active registration not found", 404, "REGISTRATION_NOT_FOUND");
    }

    existing.status = "cancelled";
    const activeCount = session.attendees.filter((a) => a.status !== "cancelled").length;
    await this.communityRepository.saveLiveAttendees(session.id, session.attendees, activeCount);

    return {
      sessionId: session.id,
      userId,
      status: "cancelled",
      registeredAt: existing.registeredAt.toISOString(),
      joinedAt: existing.joinedAt ? existing.joinedAt.toISOString() : null,
    };
  }

  public async joinLiveSession(
    userId: string,
    sessionId: string,
  ): Promise<LiveSessionJoinPayloadDto> {
    const session = await this.communityRepository.findLiveSessionById(sessionId);
    if (!session) {
      throw new AppError("Live session not found", 404, "LIVE_SESSION_NOT_FOUND");
    }
    if (session.status === "cancelled") {
      throw new AppError("This live session was cancelled", 400, "SESSION_CANCELLED");
    }

    const isHost = session.teacherId === userId;
    const attendee = session.attendees.find((a) => a.userId === userId && a.status !== "cancelled");

    if (!isHost && !attendee) {
      throw new AppError(
        "Register for this live session before joining the room",
        403,
        "NOT_REGISTERED",
      );
    }

    const now = new Date();
    let attendeeStatus: "registered" | "attended" | "cancelled" = attendee?.status ?? "attended";

    if (attendee) {
      attendee.joinedAt = attendee.joinedAt ?? now;
      attendee.status = "attended";
      attendeeStatus = "attended";
      const activeCount = session.attendees.filter((a) => a.status !== "cancelled").length;
      await this.communityRepository.saveLiveAttendees(session.id, session.attendees, activeCount);
    }

    const user = await this.authRepository.findUserById(userId);
    const authorizedJoinUrl = await this.liveRoomProvider.buildAuthorizedJoinUrl({
      externalRoomId: session.externalRoomId,
      baseJoinUrl: session.joinUrl,
      userId,
      displayName: user?.fullName ?? "SkillSphere User",
      isHost,
    });

    const enrichedSession = await this.communityRepository.enrichLiveSession(session, userId);
    return {
      session: enrichedSession,
      joinUrl: authorizedJoinUrl,
      providerName: session.providerName,
      externalRoomId: session.externalRoomId,
      attendeeStatus,
    };
  }

  public async getLiveSessionAttendance(
    teacherId: string,
    sessionId: string,
  ): Promise<LiveAttendanceDto[]> {
    const session = await this.communityRepository.findLiveSessionById(sessionId);
    if (!session) {
      throw new AppError("Live session not found", 404, "LIVE_SESSION_NOT_FOUND");
    }
    if (session.teacherId !== teacherId) {
      throw new AppError("You can only inspect attendance for your own sessions", 403, "FORBIDDEN");
    }
    return this.communityRepository.enrichLiveAttendance(session.attendees);
  }

  public async listConversations(userId: string): Promise<ConversationDto[]> {
    const records = await this.communityRepository.listUserConversations(userId);
    return Promise.all(
      records.map((conv) => this.communityRepository.enrichConversation(conv, userId)),
    );
  }

  public async createOrOpenConversation(
    userId: string,
    input: CreateConversationInput,
  ): Promise<{ conversation: ConversationDto; messages: DirectMessageDto[] }> {
    if (input.recipientId === userId) {
      throw new AppError(
        "Cannot start a direct conversation with yourself",
        400,
        "VALIDATION_ERROR",
      );
    }
    const recipient = await this.authRepository.findUserById(input.recipientId);
    if (!recipient || recipient.status !== "active") {
      throw new AppError("Recipient account not found", 404, "USER_NOT_FOUND");
    }

    if (input.courseId) {
      const course = await this.courseRepository.findCourseById(input.courseId);
      if (!course) {
        throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
      }
    }

    const conv = await this.communityRepository.findOrCreateConversation({
      participantIds: [userId, input.recipientId],
      courseId: input.courseId ?? null,
    });

    if (input.initialMessage) {
      await this.sendMessage(userId, conv.id, { body: input.initialMessage });
    }

    const refreshed = (await this.communityRepository.findConversationById(conv.id)) ?? conv;
    const [enriched, messages] = await Promise.all([
      this.communityRepository.enrichConversation(refreshed, userId),
      this.communityRepository.listMessages(conv.id),
    ]);
    return { conversation: enriched, messages };
  }

  public async getConversationMessages(
    userId: string,
    conversationId: string,
  ): Promise<{ conversation: ConversationDto; messages: DirectMessageDto[] }> {
    const conv = await this.communityRepository.findConversationById(conversationId);
    if (!conv) {
      throw new AppError("Conversation not found", 404, "CONVERSATION_NOT_FOUND");
    }
    if (!conv.participantIds.includes(userId)) {
      throw new AppError("You do not have access to this conversation", 403, "FORBIDDEN");
    }

    const [enriched, messages] = await Promise.all([
      this.communityRepository.enrichConversation(conv, userId),
      this.communityRepository.listMessages(conversationId),
    ]);
    return { conversation: enriched, messages };
  }

  public async sendMessage(
    userId: string,
    conversationId: string,
    input: SendMessageInput,
  ): Promise<DirectMessageDto> {
    const conv = await this.communityRepository.findConversationById(conversationId);
    if (!conv) {
      throw new AppError("Conversation not found", 404, "CONVERSATION_NOT_FOUND");
    }
    if (!conv.participantIds.includes(userId)) {
      throw new AppError("You are not a participant in this conversation", 403, "FORBIDDEN");
    }

    const recipients = conv.participantIds.filter((pid) => pid !== userId);
    const message = await this.communityRepository.createMessage({
      conversationId,
      senderId: userId,
      body: input.body,
      recipientIds: recipients,
    });

    this.realtime.emitToConversation(conversationId, "message:new", { message });
    for (const rid of recipients) {
      this.realtime.emitToUser(rid, "message:new", { message });
    }

    await this.dispatchNotifications(
      recipients.map((rid) => ({
        userId: rid,
        type: "new_message",
        title: `New message from ${message.senderName ?? "SkillSphere User"}`,
        body: input.body.slice(0, 120),
        link: `/messages?conversation=${conversationId}`,
      })),
    );

    return message;
  }

  public async markConversationRead(userId: string, conversationId: string): Promise<void> {
    const conv = await this.communityRepository.findConversationById(conversationId);
    if (!conv) {
      throw new AppError("Conversation not found", 404, "CONVERSATION_NOT_FOUND");
    }
    if (!conv.participantIds.includes(userId)) {
      throw new AppError("You do not have access to this conversation", 403, "FORBIDDEN");
    }
    await this.communityRepository.markConversationRead(conversationId, userId);
  }

  private async verifyCourseDiscussionAccess(userId: string, courseId: string) {
    const course = await this.courseRepository.findCourseById(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }
    const isTeacher = course.teacherId === userId;
    if (!isTeacher) {
      const enrollment = await this.learningRepository.findEnrollment(userId, course.id);
      if (!enrollment) {
        throw new AppError(
          "Enroll in this course to access course discussions",
          403,
          "NOT_ENROLLED",
        );
      }
    }
    return { course, isTeacher };
  }

  public async listCourseDiscussions(
    userId: string,
    courseId: string,
  ): Promise<DiscussionThreadDto[]> {
    await this.verifyCourseDiscussionAccess(userId, courseId);
    return this.communityRepository.listCourseDiscussions(courseId);
  }

  public async createCourseDiscussion(
    userId: string,
    courseId: string,
    input: CreateDiscussionThreadInput,
  ): Promise<DiscussionThreadDto> {
    const { course, isTeacher } = await this.verifyCourseDiscussionAccess(userId, courseId);
    const thread = await this.communityRepository.createDiscussionThread({
      courseId: course.id,
      lessonId: input.lessonId ?? null,
      authorId: userId,
      authorRoleBadge: isTeacher ? "instructor" : "learner",
      title: input.title,
      body: input.body,
      isPinned: false,
    });
    this.realtime.emitToCourse(course.id, "discussion:new", { thread });
    return thread;
  }

  public async replyToDiscussion(
    userId: string,
    courseId: string,
    threadId: string,
    input: CreateDiscussionReplyInput,
  ): Promise<DiscussionThreadDto> {
    const { course, isTeacher } = await this.verifyCourseDiscussionAccess(userId, courseId);
    const thread = await this.communityRepository.findDiscussionThreadById(threadId);
    if (!thread || thread.courseId !== course.id || thread.isHidden) {
      throw new AppError("Discussion thread not found", 404, "THREAD_NOT_FOUND");
    }
    if (thread.isLocked) {
      throw new AppError("This discussion thread is locked", 403, "THREAD_LOCKED");
    }

    const updated = await this.communityRepository.addDiscussionReply({
      threadId: thread.id,
      authorId: userId,
      authorRoleBadge: isTeacher ? "instructor" : "learner",
      body: input.body,
      isInstructorAnswer: isTeacher && input.isInstructorAnswer,
    });
    if (!updated) {
      throw new AppError("Discussion thread not found", 404, "THREAD_NOT_FOUND");
    }

    this.realtime.emitToCourse(course.id, "discussion:reply", {
      courseId: course.id,
      threadId: thread.id,
      thread: updated,
    });

    if (thread.authorId !== userId) {
      await this.dispatchNotifications([
        {
          userId: thread.authorId,
          type: "discussion_reply",
          title: `New reply on "${thread.title}"`,
          body: input.body.slice(0, 120),
          link: `/learn/${course.slug}`,
        },
      ]);
    }

    return updated;
  }

  public async postCourseAnnouncement(
    teacherId: string,
    courseId: string,
    input: CreateAnnouncementInput,
  ): Promise<DiscussionThreadDto> {
    const course = await this.courseRepository.findCourseById(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }
    if (course.teacherId !== teacherId) {
      throw new AppError(
        "Only the course instructor can post course announcements",
        403,
        "FORBIDDEN",
      );
    }

    const thread = await this.communityRepository.createDiscussionThread({
      courseId: course.id,
      lessonId: null,
      authorId: teacherId,
      authorRoleBadge: "instructor",
      title: `[Announcement] ${input.title}`,
      body: input.body,
      isPinned: true,
    });

    const enrollments = await this.learningRepository.listCourseEnrollments(course.id);
    await this.dispatchNotifications(
      enrollments
        .filter((e) => e.userId !== teacherId)
        .map((e) => ({
          userId: e.userId,
          type: "announcement",
          title: `${course.title}: ${input.title}`,
          body: input.body.slice(0, 140),
          link: `/learn/${course.slug}`,
        })),
    );

    this.realtime.emitToCourse(course.id, "discussion:new", { thread });
    return thread;
  }

  public async listCourseReviews(courseIdOrSlug: string): Promise<{
    reviews: CourseReviewDto[];
    summary: CourseReviewSummaryDto;
  }> {
    const course = await this.courseRepository.findCourseBySlugOrId(courseIdOrSlug);
    if (!course || course.status !== "published") {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    const reviews = await this.communityRepository.listCourseReviews(course.id);
    return {
      reviews,
      summary: {
        ratingAverage: course.ratingAverage,
        ratingCount: course.ratingCount,
        recentReviews: reviews.slice(0, 5).map((r) => ({
          id: r.id,
          reviewerName: r.reviewerName,
          rating: r.rating,
          comment: r.comment,
          createdAt: r.createdAt,
        })),
      },
    };
  }

  public async upsertCourseReview(
    userId: string,
    courseIdOrSlug: string,
    input: UpsertCourseReviewInput,
  ): Promise<{ review: CourseReviewDto; summary: CourseReviewSummaryDto }> {
    const course = await this.courseRepository.findCourseBySlugOrId(courseIdOrSlug);
    if (!course || course.status !== "published") {
      throw new AppError("Published course not found", 404, "COURSE_NOT_FOUND");
    }

    const enrollment = await this.learningRepository.findEnrollment(userId, course.id);
    if (!enrollment) {
      throw new AppError(
        "Only enrolled learners can submit a verified review for this course",
        403,
        "NOT_ENROLLED",
      );
    }

    const result = await this.communityRepository.upsertReview({
      courseId: course.id,
      userId,
      rating: input.rating,
      title: input.title,
      comment: input.comment,
    });

    const recent = await this.communityRepository.listCourseReviews(course.id);
    return {
      review: result.review,
      summary: {
        ratingAverage: result.ratingAverage,
        ratingCount: result.ratingCount,
        recentReviews: recent.slice(0, 5).map((r) => ({
          id: r.id,
          reviewerName: r.reviewerName,
          rating: r.rating,
          comment: r.comment,
          createdAt: r.createdAt,
        })),
      },
    };
  }

  public async listNotifications(userId: string): Promise<{
    notifications: NotificationDto[];
    unreadCount: number;
  }> {
    return this.communityRepository.listUserNotifications(userId);
  }

  public async markNotificationRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationDto> {
    const updated = await this.communityRepository.markNotificationRead(notificationId, userId);
    if (!updated) {
      throw new AppError("Notification not found", 404, "NOTIFICATION_NOT_FOUND");
    }
    return updated;
  }

  public async markAllNotificationsRead(userId: string): Promise<void> {
    await this.communityRepository.markAllNotificationsRead(userId);
  }

  public async createCommunityReport(
    userId: string,
    input: CreateCommunityReportInput,
  ): Promise<CommunityReportDto> {
    if (input.targetType === "review") {
      const rev = await this.communityRepository.findReviewById(input.targetId);
      if (!rev) throw new AppError("Reported review not found", 404, "TARGET_NOT_FOUND");
    } else if (input.targetType === "discussion") {
      const thread = await this.communityRepository.findDiscussionThreadById(input.targetId);
      if (!thread) throw new AppError("Reported discussion not found", 404, "TARGET_NOT_FOUND");
    } else {
      const msg = await this.communityRepository.findMessageById(input.targetId);
      if (!msg) throw new AppError("Reported message not found", 404, "TARGET_NOT_FOUND");
    }

    return this.communityRepository.createCommunityReport({
      reporterId: userId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      details: input.details,
    });
  }

  public async listCommunityReports(): Promise<CommunityReportDto[]> {
    return this.communityRepository.listCommunityReports();
  }

  public async resolveCommunityReport(
    adminId: string,
    reportId: string,
    input: ResolveCommunityReportInput,
  ): Promise<CommunityReportDto> {
    const report = await this.communityRepository.findCommunityReportById(reportId);
    if (!report) {
      throw new AppError("Community report not found", 404, "REPORT_NOT_FOUND");
    }

    if (input.action === "hide_target") {
      if (report.targetType === "review") {
        await this.communityRepository.hideReview(report.targetId);
      } else if (report.targetType === "discussion") {
        await this.communityRepository.hideDiscussionThread(report.targetId);
      } else {
        await this.communityRepository.hideMessage(report.targetId);
      }
    }

    const nextStatus = input.action === "dismiss" ? "dismissed" : "resolved";
    const resolved = await this.communityRepository.resolveCommunityReport({
      reportId,
      resolvedBy: adminId,
      status: nextStatus,
      resolutionNotes: input.resolutionNotes,
    });

    await this.courseRepository.createAuditLog({
      actorId: adminId,
      action: `community_report.${input.action}`,
      targetType: report.targetType,
      targetId: report.targetId,
      metadata: {
        reportId,
        resolutionNotes: input.resolutionNotes,
      },
    });

    return resolved!;
  }
}
