import crypto from "node:crypto";
import type {
  CommunityReportDto,
  CommunityReportStatus,
  CommunityReportTargetType,
  ConversationDto,
  ConversationParticipantDto,
  CourseReviewDto,
  DirectMessageDto,
  DiscussionAuthorBadge,
  DiscussionReplyDto,
  DiscussionThreadDto,
  LiveAttendanceDto,
  LiveAttendanceStatus,
  LiveSessionAccessMode,
  LiveSessionDto,
  LiveSessionStatus,
  NotificationDto,
  NotificationType,
} from "@skillsphere/shared-types";
import mongoose from "mongoose";
import {
  CommunityReportModel,
  ConversationModel,
  CourseDiscussionModel,
  LiveSessionModel,
  MessageModel,
  NotificationModel,
  ReviewModel,
} from "../../database/models/index.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import type { ICourseRepository } from "../courses/course.repository.js";

export interface StoredLiveAttendeeRecord {
  userId: string;
  registeredAt: Date;
  joinedAt: Date | null;
  leftAt: Date | null;
  status: LiveAttendanceStatus;
}

export interface StoredLiveSessionRecord {
  id: string;
  teacherId: string;
  courseId: string | null;
  title: string;
  description: string;
  scheduledStartAt: Date;
  durationMinutes: number;
  maxSeats: number;
  registeredCount: number;
  accessMode: LiveSessionAccessMode;
  status: LiveSessionStatus;
  providerName: string;
  externalRoomId: string;
  joinUrl: string;
  recordingUrl: string | null;
  attendees: StoredLiveAttendeeRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredConversationRecord {
  id: string;
  participantIds: string[];
  courseId: string | null;
  lastMessageAt: Date;
  lastMessagePreview: string;
  unreadCounts: Record<string, number>;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredMessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  readBy: string[];
  isDeleted: boolean;
  createdAt: Date;
}

export interface StoredDiscussionReplyRecord {
  replyId: string;
  authorId: string;
  authorRoleBadge: DiscussionAuthorBadge;
  body: string;
  isInstructorAnswer: boolean;
  createdAt: Date;
}

export interface StoredDiscussionThreadRecord {
  id: string;
  courseId: string;
  lessonId: string | null;
  authorId: string;
  authorRoleBadge: DiscussionAuthorBadge;
  title: string;
  body: string;
  isPinned: boolean;
  isLocked: boolean;
  isHidden: boolean;
  replies: StoredDiscussionReplyRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredCourseReviewRecord {
  id: string;
  courseId: string;
  userId: string;
  rating: number;
  title: string;
  comment: string;
  isHidden: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICommunityRepository {
  createLiveSession(input: {
    teacherId: string;
    courseId: string | null;
    title: string;
    description: string;
    scheduledStartAt: Date;
    durationMinutes: number;
    maxSeats: number;
    accessMode: LiveSessionAccessMode;
    providerName: string;
    externalRoomId: string;
    joinUrl: string;
  }): Promise<StoredLiveSessionRecord>;
  findLiveSessionById(sessionId: string): Promise<StoredLiveSessionRecord | null>;
  listLiveSessions(): Promise<StoredLiveSessionRecord[]>;
  updateLiveSession(
    sessionId: string,
    updates: Partial<{
      title: string;
      description: string;
      scheduledStartAt: Date;
      durationMinutes: number;
      maxSeats: number;
      accessMode: LiveSessionAccessMode;
      status: LiveSessionStatus;
      recordingUrl: string | null;
    }>,
  ): Promise<StoredLiveSessionRecord | null>;
  saveLiveAttendees(
    sessionId: string,
    attendees: StoredLiveAttendeeRecord[],
    registeredCount: number,
  ): Promise<StoredLiveSessionRecord | null>;
  enrichLiveSession(
    record: StoredLiveSessionRecord,
    viewerUserId?: string,
  ): Promise<LiveSessionDto>;
  enrichLiveAttendance(attendees: StoredLiveAttendeeRecord[]): Promise<LiveAttendanceDto[]>;

  findOrCreateConversation(input: {
    participantIds: [string, string];
    courseId: string | null;
  }): Promise<StoredConversationRecord>;
  findConversationById(conversationId: string): Promise<StoredConversationRecord | null>;
  listUserConversations(userId: string): Promise<StoredConversationRecord[]>;
  enrichConversation(
    record: StoredConversationRecord,
    viewerUserId: string,
  ): Promise<ConversationDto>;
  createMessage(input: {
    conversationId: string;
    senderId: string;
    body: string;
    recipientIds: string[];
  }): Promise<DirectMessageDto>;
  listMessages(conversationId: string): Promise<DirectMessageDto[]>;
  markConversationRead(conversationId: string, userId: string): Promise<void>;
  findMessageById(messageId: string): Promise<StoredMessageRecord | null>;
  hideMessage(messageId: string): Promise<void>;

  createDiscussionThread(input: {
    courseId: string;
    lessonId: string | null;
    authorId: string;
    authorRoleBadge: DiscussionAuthorBadge;
    title: string;
    body: string;
    isPinned?: boolean;
  }): Promise<DiscussionThreadDto>;
  findDiscussionThreadById(threadId: string): Promise<StoredDiscussionThreadRecord | null>;
  listCourseDiscussions(courseId: string): Promise<DiscussionThreadDto[]>;
  addDiscussionReply(input: {
    threadId: string;
    authorId: string;
    authorRoleBadge: DiscussionAuthorBadge;
    body: string;
    isInstructorAnswer: boolean;
  }): Promise<DiscussionThreadDto | null>;
  hideDiscussionThread(threadId: string): Promise<void>;

  upsertReview(input: {
    courseId: string;
    userId: string;
    rating: number;
    title: string;
    comment: string;
  }): Promise<{ review: CourseReviewDto; ratingAverage: number; ratingCount: number }>;
  listCourseReviews(courseId: string): Promise<CourseReviewDto[]>;
  findReviewById(reviewId: string): Promise<StoredCourseReviewRecord | null>;
  hideReview(
    reviewId: string,
  ): Promise<{ courseId: string; ratingAverage: number; ratingCount: number } | null>;

  createNotifications(
    items: Array<{
      userId: string;
      type: NotificationType;
      title: string;
      body: string;
      link: string;
    }>,
  ): Promise<NotificationDto[]>;
  listUserNotifications(userId: string): Promise<{
    notifications: NotificationDto[];
    unreadCount: number;
  }>;
  markNotificationRead(notificationId: string, userId: string): Promise<NotificationDto | null>;
  markAllNotificationsRead(userId: string): Promise<void>;

  createCommunityReport(input: {
    reporterId: string;
    targetType: CommunityReportTargetType;
    targetId: string;
    reason: string;
    details: string;
  }): Promise<CommunityReportDto>;
  findCommunityReportById(reportId: string): Promise<CommunityReportDto | null>;
  listCommunityReports(): Promise<CommunityReportDto[]>;
  resolveCommunityReport(input: {
    reportId: string;
    resolvedBy: string;
    status: CommunityReportStatus;
    resolutionNotes: string;
  }): Promise<CommunityReportDto | null>;
}

function isObjectIdString(value: string): boolean {
  return mongoose.Types.ObjectId.isValid(value) && /^[a-fA-F0-9]{24}$/.test(value);
}

function buildParticipantKey(participantIds: [string, string], courseId: string | null): string {
  const sorted = [...participantIds].sort().join(":");
  return courseId ? `${sorted}:${courseId}` : sorted;
}

export class MongoCommunityRepository implements ICommunityRepository {
  constructor(
    private readonly authRepo: IAuthRepository,
    private readonly courseRepo: ICourseRepository,
  ) {}

  private mapLiveSession(doc: {
    _id: mongoose.Types.ObjectId;
    teacherId: mongoose.Types.ObjectId;
    courseId: mongoose.Types.ObjectId | null;
    title: string;
    description: string;
    scheduledStartAt: Date;
    durationMinutes: number;
    maxSeats: number;
    registeredCount: number;
    accessMode: LiveSessionAccessMode;
    status: LiveSessionStatus;
    providerName: string;
    externalRoomId: string;
    joinUrl?: string;
    recordingUrl: string | null;
    attendees: Array<{
      userId: mongoose.Types.ObjectId;
      registeredAt: Date;
      joinedAt: Date | null;
      leftAt: Date | null;
      status: LiveAttendanceStatus;
    }>;
    createdAt: Date;
    updatedAt: Date;
  }): StoredLiveSessionRecord {
    return {
      id: doc._id.toString(),
      teacherId: doc.teacherId.toString(),
      courseId: doc.courseId ? doc.courseId.toString() : null,
      title: doc.title,
      description: doc.description,
      scheduledStartAt: doc.scheduledStartAt,
      durationMinutes: doc.durationMinutes,
      maxSeats: doc.maxSeats,
      registeredCount: doc.registeredCount,
      accessMode: doc.accessMode,
      status: doc.status,
      providerName: doc.providerName,
      externalRoomId: doc.externalRoomId,
      joinUrl: doc.joinUrl ?? "",
      recordingUrl: doc.recordingUrl,
      attendees: doc.attendees.map((a) => ({
        userId: a.userId.toString(),
        registeredAt: a.registeredAt,
        joinedAt: a.joinedAt,
        leftAt: a.leftAt,
        status: a.status,
      })),
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  public async enrichLiveSession(
    record: StoredLiveSessionRecord,
    viewerUserId?: string,
  ): Promise<LiveSessionDto> {
    const [teacher, course] = await Promise.all([
      this.authRepo.findUserById(record.teacherId),
      record.courseId ? this.courseRepo.findCourseById(record.courseId) : Promise.resolve(null),
    ]);
    const attendee = viewerUserId
      ? record.attendees.find((a) => a.userId === viewerUserId && a.status !== "cancelled")
      : undefined;

    return {
      id: record.id,
      teacherId: record.teacherId,
      ...(teacher ? { teacherName: teacher.fullName } : {}),
      courseId: record.courseId,
      ...(course ? { courseTitle: course.title } : {}),
      title: record.title,
      description: record.description,
      scheduledStartAt: record.scheduledStartAt.toISOString(),
      durationMinutes: record.durationMinutes,
      maxSeats: record.maxSeats,
      registeredCount: record.registeredCount,
      accessMode: record.accessMode,
      status: record.status,
      providerName: record.providerName,
      recordingUrl: record.recordingUrl,
      ...(viewerUserId
        ? {
            isRegistered: Boolean(attendee),
            isAttended: attendee?.status === "attended",
          }
        : {}),
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  public async enrichLiveAttendance(
    attendees: StoredLiveAttendeeRecord[],
  ): Promise<LiveAttendanceDto[]> {
    return Promise.all(
      attendees.map(async (item) => {
        const user = await this.authRepo.findUserById(item.userId);
        return {
          userId: item.userId,
          fullName: user?.fullName ?? "SkillSphere Learner",
          registeredAt: item.registeredAt.toISOString(),
          joinedAt: item.joinedAt ? item.joinedAt.toISOString() : null,
          leftAt: item.leftAt ? item.leftAt.toISOString() : null,
          status: item.status,
        };
      }),
    );
  }

  public async createLiveSession(input: {
    teacherId: string;
    courseId: string | null;
    title: string;
    description: string;
    scheduledStartAt: Date;
    durationMinutes: number;
    maxSeats: number;
    accessMode: LiveSessionAccessMode;
    providerName: string;
    externalRoomId: string;
    joinUrl: string;
  }): Promise<StoredLiveSessionRecord> {
    const doc = await LiveSessionModel.create({
      teacherId: new mongoose.Types.ObjectId(input.teacherId),
      courseId:
        input.courseId && isObjectIdString(input.courseId)
          ? new mongoose.Types.ObjectId(input.courseId)
          : null,
      title: input.title,
      description: input.description,
      scheduledStartAt: input.scheduledStartAt,
      durationMinutes: input.durationMinutes,
      maxSeats: input.maxSeats,
      registeredCount: 0,
      accessMode: input.accessMode,
      status: "scheduled",
      providerName: input.providerName,
      externalRoomId: input.externalRoomId,
      joinUrl: input.joinUrl,
      recordingUrl: null,
      attendees: [],
    });
    return this.mapLiveSession(doc);
  }

  public async findLiveSessionById(sessionId: string): Promise<StoredLiveSessionRecord | null> {
    if (!isObjectIdString(sessionId)) return null;
    const doc = await LiveSessionModel.findById(sessionId).select("+joinUrl").lean();
    return doc ? this.mapLiveSession(doc) : null;
  }

  public async listLiveSessions(): Promise<StoredLiveSessionRecord[]> {
    const docs = await LiveSessionModel.find().sort({ scheduledStartAt: 1 }).limit(100).lean();
    return docs.map((d) => this.mapLiveSession(d));
  }

  public async updateLiveSession(
    sessionId: string,
    updates: Partial<{
      title: string;
      description: string;
      scheduledStartAt: Date;
      durationMinutes: number;
      maxSeats: number;
      accessMode: LiveSessionAccessMode;
      status: LiveSessionStatus;
      recordingUrl: string | null;
    }>,
  ): Promise<StoredLiveSessionRecord | null> {
    if (!isObjectIdString(sessionId)) return null;
    const doc = await LiveSessionModel.findByIdAndUpdate(
      sessionId,
      { $set: updates },
      { new: true },
    )
      .select("+joinUrl")
      .lean();
    return doc ? this.mapLiveSession(doc) : null;
  }

  public async saveLiveAttendees(
    sessionId: string,
    attendees: StoredLiveAttendeeRecord[],
    registeredCount: number,
  ): Promise<StoredLiveSessionRecord | null> {
    if (!isObjectIdString(sessionId)) return null;
    const doc = await LiveSessionModel.findByIdAndUpdate(
      sessionId,
      {
        $set: {
          attendees: attendees.map((a) => ({
            userId: new mongoose.Types.ObjectId(a.userId),
            registeredAt: a.registeredAt,
            joinedAt: a.joinedAt,
            leftAt: a.leftAt,
            status: a.status,
          })),
          registeredCount,
        },
      },
      { new: true },
    )
      .select("+joinUrl")
      .lean();
    return doc ? this.mapLiveSession(doc) : null;
  }

  private mapConversation(doc: {
    _id: mongoose.Types.ObjectId;
    participantIds: mongoose.Types.ObjectId[];
    courseId: mongoose.Types.ObjectId | null;
    lastMessageAt: Date;
    lastMessagePreview: string;
    unreadCounts: Map<string, number> | Record<string, number>;
    createdAt: Date;
    updatedAt: Date;
  }): StoredConversationRecord {
    const unread: Record<string, number> = {};
    if (doc.unreadCounts instanceof Map) {
      for (const [k, v] of doc.unreadCounts.entries()) unread[k] = v;
    } else if (doc.unreadCounts) {
      Object.assign(unread, doc.unreadCounts);
    }

    return {
      id: doc._id.toString(),
      participantIds: doc.participantIds.map((p) => p.toString()),
      courseId: doc.courseId ? doc.courseId.toString() : null,
      lastMessageAt: doc.lastMessageAt,
      lastMessagePreview: doc.lastMessagePreview,
      unreadCounts: unread,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  public async findOrCreateConversation(input: {
    participantIds: [string, string];
    courseId: string | null;
  }): Promise<StoredConversationRecord> {
    const participantKey = buildParticipantKey(input.participantIds, input.courseId);
    const existing = await ConversationModel.findOne({ participantKey }).lean();
    if (existing) return this.mapConversation(existing);

    const sortedIds = [...input.participantIds].sort();
    const doc = await ConversationModel.create({
      participantIds: sortedIds.map((id) => new mongoose.Types.ObjectId(id)),
      participantKey,
      courseId:
        input.courseId && isObjectIdString(input.courseId)
          ? new mongoose.Types.ObjectId(input.courseId)
          : null,
      lastMessageAt: new Date(),
      lastMessagePreview: "",
      unreadCounts: {},
    });
    return this.mapConversation(doc);
  }

  public async findConversationById(
    conversationId: string,
  ): Promise<StoredConversationRecord | null> {
    if (!isObjectIdString(conversationId)) return null;
    const doc = await ConversationModel.findById(conversationId).lean();
    return doc ? this.mapConversation(doc) : null;
  }

  public async listUserConversations(userId: string): Promise<StoredConversationRecord[]> {
    if (!isObjectIdString(userId)) return [];
    const docs = await ConversationModel.find({
      participantIds: new mongoose.Types.ObjectId(userId),
    })
      .sort({ lastMessageAt: -1 })
      .limit(50)
      .lean();
    return docs.map((d) => this.mapConversation(d));
  }

  public async enrichConversation(
    record: StoredConversationRecord,
    viewerUserId: string,
  ): Promise<ConversationDto> {
    const participants: ConversationParticipantDto[] = [];
    for (const pid of record.participantIds) {
      const user = await this.authRepo.findUserById(pid);
      if (user) {
        participants.push({
          userId: user.id,
          fullName: user.fullName,
          headline: user.headline,
          isTeacher: user.capabilities.teacher,
        });
      }
    }
    const course = record.courseId ? await this.courseRepo.findCourseById(record.courseId) : null;
    return {
      id: record.id,
      participantIds: [...record.participantIds],
      participants,
      courseId: record.courseId,
      ...(course ? { courseTitle: course.title } : {}),
      lastMessageAt: record.lastMessageAt.toISOString(),
      lastMessagePreview: record.lastMessagePreview,
      unreadCount: record.unreadCounts[viewerUserId] ?? 0,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  public async createMessage(input: {
    conversationId: string;
    senderId: string;
    body: string;
    recipientIds: string[];
  }): Promise<DirectMessageDto> {
    const doc = await MessageModel.create({
      conversationId: new mongoose.Types.ObjectId(input.conversationId),
      senderId: new mongoose.Types.ObjectId(input.senderId),
      body: input.body,
      readBy: [input.senderId],
      isDeleted: false,
    });

    const incFields: Record<string, number> = {};
    for (const rid of input.recipientIds) {
      incFields[`unreadCounts.${rid}`] = 1;
    }

    await ConversationModel.findByIdAndUpdate(input.conversationId, {
      $set: {
        lastMessageAt: doc.createdAt,
        lastMessagePreview: input.body.slice(0, 140),
      },
      ...(Object.keys(incFields).length > 0 ? { $inc: incFields } : {}),
    });

    const sender = await this.authRepo.findUserById(input.senderId);
    return {
      id: doc._id.toString(),
      conversationId: input.conversationId,
      senderId: input.senderId,
      ...(sender ? { senderName: sender.fullName } : {}),
      body: doc.body,
      readBy: [...doc.readBy],
      isDeleted: doc.isDeleted,
      createdAt: doc.createdAt.toISOString(),
    };
  }

  public async listMessages(conversationId: string): Promise<DirectMessageDto[]> {
    if (!isObjectIdString(conversationId)) return [];
    const docs = await MessageModel.find({
      conversationId: new mongoose.Types.ObjectId(conversationId),
    })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    return Promise.all(
      docs.map(async (doc) => {
        const sender = await this.authRepo.findUserById(doc.senderId.toString());
        return {
          id: doc._id.toString(),
          conversationId,
          senderId: doc.senderId.toString(),
          ...(sender ? { senderName: sender.fullName } : {}),
          body: doc.isDeleted ? "[Message removed by moderator]" : doc.body,
          readBy: [...doc.readBy],
          isDeleted: doc.isDeleted,
          createdAt: doc.createdAt.toISOString(),
        };
      }),
    );
  }

  public async markConversationRead(conversationId: string, userId: string): Promise<void> {
    if (!isObjectIdString(conversationId)) return;
    await Promise.all([
      ConversationModel.findByIdAndUpdate(conversationId, {
        $set: { [`unreadCounts.${userId}`]: 0 },
      }),
      MessageModel.updateMany(
        { conversationId: new mongoose.Types.ObjectId(conversationId) },
        { $addToSet: { readBy: userId } },
      ),
    ]);
  }

  public async findMessageById(messageId: string): Promise<StoredMessageRecord | null> {
    if (!isObjectIdString(messageId)) return null;
    const doc = await MessageModel.findById(messageId).lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      conversationId: doc.conversationId.toString(),
      senderId: doc.senderId.toString(),
      body: doc.body,
      readBy: [...doc.readBy],
      isDeleted: doc.isDeleted,
      createdAt: doc.createdAt,
    };
  }

  public async hideMessage(messageId: string): Promise<void> {
    if (!isObjectIdString(messageId)) return;
    await MessageModel.findByIdAndUpdate(messageId, { $set: { isDeleted: true } });
  }

  private async enrichDiscussionThread(doc: {
    _id: mongoose.Types.ObjectId;
    courseId: mongoose.Types.ObjectId;
    lessonId: string | null;
    authorId: mongoose.Types.ObjectId;
    authorRoleBadge: DiscussionAuthorBadge;
    title: string;
    body: string;
    isPinned: boolean;
    isLocked: boolean;
    replies: Array<{
      replyId: string;
      authorId: mongoose.Types.ObjectId;
      authorRoleBadge: DiscussionAuthorBadge;
      body: string;
      isInstructorAnswer: boolean;
      createdAt: Date;
    }>;
    createdAt: Date;
    updatedAt: Date;
  }): Promise<DiscussionThreadDto> {
    const author = await this.authRepo.findUserById(doc.authorId.toString());
    const replies: DiscussionReplyDto[] = await Promise.all(
      doc.replies.map(async (r) => {
        const replyAuthor = await this.authRepo.findUserById(r.authorId.toString());
        return {
          replyId: r.replyId,
          authorId: r.authorId.toString(),
          ...(replyAuthor ? { authorName: replyAuthor.fullName } : {}),
          authorRoleBadge: r.authorRoleBadge,
          body: r.body,
          isInstructorAnswer: r.isInstructorAnswer,
          createdAt: r.createdAt.toISOString(),
        };
      }),
    );

    return {
      id: doc._id.toString(),
      courseId: doc.courseId.toString(),
      lessonId: doc.lessonId,
      authorId: doc.authorId.toString(),
      ...(author ? { authorName: author.fullName } : {}),
      authorRoleBadge: doc.authorRoleBadge,
      title: doc.title,
      body: doc.body,
      isPinned: doc.isPinned,
      isLocked: doc.isLocked,
      replies,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  public async createDiscussionThread(input: {
    courseId: string;
    lessonId: string | null;
    authorId: string;
    authorRoleBadge: DiscussionAuthorBadge;
    title: string;
    body: string;
    isPinned?: boolean;
  }): Promise<DiscussionThreadDto> {
    const doc = await CourseDiscussionModel.create({
      courseId: new mongoose.Types.ObjectId(input.courseId),
      lessonId: input.lessonId,
      authorId: new mongoose.Types.ObjectId(input.authorId),
      authorRoleBadge: input.authorRoleBadge,
      title: input.title,
      body: input.body,
      isPinned: Boolean(input.isPinned),
      isLocked: false,
      isHidden: false,
      replies: [],
    });
    return this.enrichDiscussionThread(doc);
  }

  public async findDiscussionThreadById(
    threadId: string,
  ): Promise<StoredDiscussionThreadRecord | null> {
    if (!isObjectIdString(threadId)) return null;
    const doc = await CourseDiscussionModel.findById(threadId).lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      courseId: doc.courseId.toString(),
      lessonId: doc.lessonId,
      authorId: doc.authorId.toString(),
      authorRoleBadge: doc.authorRoleBadge,
      title: doc.title,
      body: doc.body,
      isPinned: doc.isPinned,
      isLocked: doc.isLocked,
      isHidden: doc.isHidden,
      replies: doc.replies.map((r) => ({
        replyId: r.replyId,
        authorId: r.authorId.toString(),
        authorRoleBadge: r.authorRoleBadge,
        body: r.body,
        isInstructorAnswer: r.isInstructorAnswer,
        createdAt: r.createdAt,
      })),
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  public async listCourseDiscussions(courseId: string): Promise<DiscussionThreadDto[]> {
    if (!isObjectIdString(courseId)) return [];
    const docs = await CourseDiscussionModel.find({
      courseId: new mongoose.Types.ObjectId(courseId),
      isHidden: { $ne: true },
    })
      .sort({ isPinned: -1, updatedAt: -1 })
      .limit(100)
      .lean();
    return Promise.all(docs.map((d) => this.enrichDiscussionThread(d)));
  }

  public async addDiscussionReply(input: {
    threadId: string;
    authorId: string;
    authorRoleBadge: DiscussionAuthorBadge;
    body: string;
    isInstructorAnswer: boolean;
  }): Promise<DiscussionThreadDto | null> {
    if (!isObjectIdString(input.threadId)) return null;
    const doc = await CourseDiscussionModel.findByIdAndUpdate(
      input.threadId,
      {
        $push: {
          replies: {
            replyId: crypto.randomUUID(),
            authorId: new mongoose.Types.ObjectId(input.authorId),
            authorRoleBadge: input.authorRoleBadge,
            body: input.body,
            isInstructorAnswer: input.isInstructorAnswer,
            createdAt: new Date(),
          },
        },
      },
      { new: true },
    ).lean();
    return doc ? this.enrichDiscussionThread(doc) : null;
  }

  public async hideDiscussionThread(threadId: string): Promise<void> {
    if (!isObjectIdString(threadId)) return;
    await CourseDiscussionModel.findByIdAndUpdate(threadId, { $set: { isHidden: true } });
  }

  private async recalculateMongoCourseRatings(
    courseId: string,
  ): Promise<{ ratingAverage: number; ratingCount: number }> {
    const visible = await ReviewModel.find({
      courseId: new mongoose.Types.ObjectId(courseId),
      isHidden: { $ne: true },
    })
      .select({ rating: 1 })
      .lean();
    const ratingCount = visible.length;
    const ratingAverage =
      ratingCount > 0
        ? Number((visible.reduce((sum, r) => sum + r.rating, 0) / ratingCount).toFixed(2))
        : 0;
    await this.courseRepo.updateCourseRatingStats(courseId, ratingAverage, ratingCount);
    return { ratingAverage, ratingCount };
  }

  public async upsertReview(input: {
    courseId: string;
    userId: string;
    rating: number;
    title: string;
    comment: string;
  }): Promise<{ review: CourseReviewDto; ratingAverage: number; ratingCount: number }> {
    const doc = await ReviewModel.findOneAndUpdate(
      {
        courseId: new mongoose.Types.ObjectId(input.courseId),
        userId: new mongoose.Types.ObjectId(input.userId),
      },
      {
        $set: {
          rating: input.rating,
          title: input.title,
          comment: input.comment,
          isHidden: false,
        },
      },
      { upsert: true, new: true },
    ).lean();

    const stats = await this.recalculateMongoCourseRatings(input.courseId);
    const user = await this.authRepo.findUserById(input.userId);
    return {
      review: {
        id: doc._id.toString(),
        courseId: input.courseId,
        userId: input.userId,
        reviewerName: user?.fullName ?? "Verified Learner",
        rating: doc.rating,
        title: doc.title,
        comment: doc.comment,
        isHidden: doc.isHidden,
        createdAt: doc.createdAt.toISOString(),
        updatedAt: doc.updatedAt.toISOString(),
      },
      ...stats,
    };
  }

  public async listCourseReviews(courseId: string): Promise<CourseReviewDto[]> {
    if (!isObjectIdString(courseId)) return [];
    const docs = await ReviewModel.find({
      courseId: new mongoose.Types.ObjectId(courseId),
      isHidden: { $ne: true },
    })
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    return Promise.all(
      docs.map(async (doc) => {
        const user = await this.authRepo.findUserById(doc.userId.toString());
        return {
          id: doc._id.toString(),
          courseId,
          userId: doc.userId.toString(),
          reviewerName: user?.fullName ?? "Verified Learner",
          rating: doc.rating,
          title: doc.title,
          comment: doc.comment,
          isHidden: doc.isHidden,
          createdAt: doc.createdAt.toISOString(),
          updatedAt: doc.updatedAt.toISOString(),
        };
      }),
    );
  }

  public async findReviewById(reviewId: string): Promise<StoredCourseReviewRecord | null> {
    if (!isObjectIdString(reviewId)) return null;
    const doc = await ReviewModel.findById(reviewId).lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      courseId: doc.courseId.toString(),
      userId: doc.userId.toString(),
      rating: doc.rating,
      title: doc.title,
      comment: doc.comment,
      isHidden: doc.isHidden,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  public async hideReview(
    reviewId: string,
  ): Promise<{ courseId: string; ratingAverage: number; ratingCount: number } | null> {
    if (!isObjectIdString(reviewId)) return null;
    const doc = await ReviewModel.findByIdAndUpdate(
      reviewId,
      { $set: { isHidden: true } },
      { new: true },
    ).lean();
    if (!doc) return null;
    const stats = await this.recalculateMongoCourseRatings(doc.courseId.toString());
    return { courseId: doc.courseId.toString(), ...stats };
  }

  public async createNotifications(
    items: Array<{
      userId: string;
      type: NotificationType;
      title: string;
      body: string;
      link: string;
    }>,
  ): Promise<NotificationDto[]> {
    const valid = items.filter((item) => isObjectIdString(item.userId));
    if (valid.length === 0) return [];
    const created = await NotificationModel.insertMany(
      valid.map((item) => ({
        userId: new mongoose.Types.ObjectId(item.userId),
        type: item.type,
        title: item.title,
        body: item.body,
        link: item.link,
        isRead: false,
      })),
    );
    return created.map((doc) => ({
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      type: doc.type,
      title: doc.title,
      body: doc.body,
      link: doc.link,
      isRead: doc.isRead,
      createdAt: doc.createdAt.toISOString(),
    }));
  }

  public async listUserNotifications(userId: string): Promise<{
    notifications: NotificationDto[];
    unreadCount: number;
  }> {
    if (!isObjectIdString(userId)) return { notifications: [], unreadCount: 0 };
    const docs = await NotificationModel.find({
      userId: new mongoose.Types.ObjectId(userId),
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const notifications = docs.map((doc) => ({
      id: doc._id.toString(),
      userId,
      type: doc.type,
      title: doc.title,
      body: doc.body,
      link: doc.link,
      isRead: doc.isRead,
      createdAt: doc.createdAt.toISOString(),
    }));
    return {
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead).length,
    };
  }

  public async markNotificationRead(
    notificationId: string,
    userId: string,
  ): Promise<NotificationDto | null> {
    if (!isObjectIdString(notificationId) || !isObjectIdString(userId)) return null;
    const doc = await NotificationModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(notificationId),
        userId: new mongoose.Types.ObjectId(userId),
      },
      { $set: { isRead: true } },
      { new: true },
    ).lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      userId,
      type: doc.type,
      title: doc.title,
      body: doc.body,
      link: doc.link,
      isRead: doc.isRead,
      createdAt: doc.createdAt.toISOString(),
    };
  }

  public async markAllNotificationsRead(userId: string): Promise<void> {
    if (!isObjectIdString(userId)) return;
    await NotificationModel.updateMany(
      { userId: new mongoose.Types.ObjectId(userId), isRead: false },
      { $set: { isRead: true } },
    );
  }

  private mapReport(doc: {
    _id: mongoose.Types.ObjectId;
    reporterId: mongoose.Types.ObjectId;
    targetType: CommunityReportTargetType;
    targetId: string;
    reason: string;
    details: string;
    status: CommunityReportStatus;
    resolvedBy: mongoose.Types.ObjectId | null;
    resolutionNotes: string;
    createdAt: Date;
    updatedAt: Date;
  }): CommunityReportDto {
    return {
      id: doc._id.toString(),
      reporterId: doc.reporterId.toString(),
      targetType: doc.targetType,
      targetId: doc.targetId,
      reason: doc.reason,
      details: doc.details,
      status: doc.status,
      resolvedBy: doc.resolvedBy ? doc.resolvedBy.toString() : null,
      resolutionNotes: doc.resolutionNotes,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  public async createCommunityReport(input: {
    reporterId: string;
    targetType: CommunityReportTargetType;
    targetId: string;
    reason: string;
    details: string;
  }): Promise<CommunityReportDto> {
    const doc = await CommunityReportModel.create({
      reporterId: new mongoose.Types.ObjectId(input.reporterId),
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      details: input.details,
      status: "open",
      resolvedBy: null,
      resolutionNotes: "",
    });
    return this.mapReport(doc);
  }

  public async findCommunityReportById(reportId: string): Promise<CommunityReportDto | null> {
    if (!isObjectIdString(reportId)) return null;
    const doc = await CommunityReportModel.findById(reportId).lean();
    return doc ? this.mapReport(doc) : null;
  }

  public async listCommunityReports(): Promise<CommunityReportDto[]> {
    const docs = await CommunityReportModel.find().sort({ createdAt: -1 }).limit(100).lean();
    return docs.map((d) => this.mapReport(d));
  }

  public async resolveCommunityReport(input: {
    reportId: string;
    resolvedBy: string;
    status: CommunityReportStatus;
    resolutionNotes: string;
  }): Promise<CommunityReportDto | null> {
    if (!isObjectIdString(input.reportId)) return null;
    const doc = await CommunityReportModel.findByIdAndUpdate(
      input.reportId,
      {
        $set: {
          status: input.status,
          resolvedBy: new mongoose.Types.ObjectId(input.resolvedBy),
          resolutionNotes: input.resolutionNotes,
        },
      },
      { new: true },
    ).lean();
    return doc ? this.mapReport(doc) : null;
  }
}

export class InMemoryCommunityRepository implements ICommunityRepository {
  private readonly liveSessions = new Map<string, StoredLiveSessionRecord>();
  private readonly conversations = new Map<string, StoredConversationRecord>();
  private readonly messages = new Map<string, StoredMessageRecord[]>();
  private readonly discussions = new Map<string, StoredDiscussionThreadRecord>();
  private readonly reviews = new Map<string, StoredCourseReviewRecord>();
  private readonly notifications: NotificationDto[] = [];
  private readonly reports = new Map<string, CommunityReportDto>();

  constructor(
    private readonly authRepo: IAuthRepository,
    private readonly courseRepo: ICourseRepository,
  ) {}

  public async createLiveSession(input: {
    teacherId: string;
    courseId: string | null;
    title: string;
    description: string;
    scheduledStartAt: Date;
    durationMinutes: number;
    maxSeats: number;
    accessMode: LiveSessionAccessMode;
    providerName: string;
    externalRoomId: string;
    joinUrl: string;
  }): Promise<StoredLiveSessionRecord> {
    const now = new Date();
    const record: StoredLiveSessionRecord = {
      id: crypto.randomUUID(),
      ...input,
      registeredCount: 0,
      status: "scheduled",
      recordingUrl: null,
      attendees: [],
      createdAt: now,
      updatedAt: now,
    };
    this.liveSessions.set(record.id, record);
    return record;
  }

  public async findLiveSessionById(sessionId: string): Promise<StoredLiveSessionRecord | null> {
    return this.liveSessions.get(sessionId) ?? null;
  }

  public async listLiveSessions(): Promise<StoredLiveSessionRecord[]> {
    return [...this.liveSessions.values()].sort(
      (a, b) => a.scheduledStartAt.getTime() - b.scheduledStartAt.getTime(),
    );
  }

  public async updateLiveSession(
    sessionId: string,
    updates: Partial<{
      title: string;
      description: string;
      scheduledStartAt: Date;
      durationMinutes: number;
      maxSeats: number;
      accessMode: LiveSessionAccessMode;
      status: LiveSessionStatus;
      recordingUrl: string | null;
    }>,
  ): Promise<StoredLiveSessionRecord | null> {
    const existing = this.liveSessions.get(sessionId);
    if (!existing) return null;
    const updated: StoredLiveSessionRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date(),
    };
    this.liveSessions.set(sessionId, updated);
    return updated;
  }

  public async saveLiveAttendees(
    sessionId: string,
    attendees: StoredLiveAttendeeRecord[],
    registeredCount: number,
  ): Promise<StoredLiveSessionRecord | null> {
    const existing = this.liveSessions.get(sessionId);
    if (!existing) return null;
    existing.attendees = attendees;
    existing.registeredCount = registeredCount;
    existing.updatedAt = new Date();
    return existing;
  }

  public async enrichLiveSession(
    record: StoredLiveSessionRecord,
    viewerUserId?: string,
  ): Promise<LiveSessionDto> {
    const [teacher, course] = await Promise.all([
      this.authRepo.findUserById(record.teacherId),
      record.courseId ? this.courseRepo.findCourseById(record.courseId) : Promise.resolve(null),
    ]);
    const attendee = viewerUserId
      ? record.attendees.find((a) => a.userId === viewerUserId && a.status !== "cancelled")
      : undefined;

    return {
      id: record.id,
      teacherId: record.teacherId,
      ...(teacher ? { teacherName: teacher.fullName } : {}),
      courseId: record.courseId,
      ...(course ? { courseTitle: course.title } : {}),
      title: record.title,
      description: record.description,
      scheduledStartAt: record.scheduledStartAt.toISOString(),
      durationMinutes: record.durationMinutes,
      maxSeats: record.maxSeats,
      registeredCount: record.registeredCount,
      accessMode: record.accessMode,
      status: record.status,
      providerName: record.providerName,
      recordingUrl: record.recordingUrl,
      ...(viewerUserId
        ? {
            isRegistered: Boolean(attendee),
            isAttended: attendee?.status === "attended",
          }
        : {}),
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  public async enrichLiveAttendance(
    attendees: StoredLiveAttendeeRecord[],
  ): Promise<LiveAttendanceDto[]> {
    return Promise.all(
      attendees.map(async (item) => {
        const user = await this.authRepo.findUserById(item.userId);
        return {
          userId: item.userId,
          fullName: user?.fullName ?? "SkillSphere Learner",
          registeredAt: item.registeredAt.toISOString(),
          joinedAt: item.joinedAt ? item.joinedAt.toISOString() : null,
          leftAt: item.leftAt ? item.leftAt.toISOString() : null,
          status: item.status,
        };
      }),
    );
  }

  public async findOrCreateConversation(input: {
    participantIds: [string, string];
    courseId: string | null;
  }): Promise<StoredConversationRecord> {
    const sorted = [...input.participantIds].sort();
    for (const conv of this.conversations.values()) {
      const samePair =
        conv.participantIds.length === 2 &&
        conv.participantIds[0] === sorted[0] &&
        conv.participantIds[1] === sorted[1];
      if (samePair && conv.courseId === input.courseId) {
        return conv;
      }
    }

    const now = new Date();
    const record: StoredConversationRecord = {
      id: crypto.randomUUID(),
      participantIds: sorted,
      courseId: input.courseId,
      lastMessageAt: now,
      lastMessagePreview: "",
      unreadCounts: {},
      createdAt: now,
      updatedAt: now,
    };
    this.conversations.set(record.id, record);
    return record;
  }

  public async findConversationById(
    conversationId: string,
  ): Promise<StoredConversationRecord | null> {
    return this.conversations.get(conversationId) ?? null;
  }

  public async listUserConversations(userId: string): Promise<StoredConversationRecord[]> {
    return [...this.conversations.values()]
      .filter((c) => c.participantIds.includes(userId))
      .sort((a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime());
  }

  public async enrichConversation(
    record: StoredConversationRecord,
    viewerUserId: string,
  ): Promise<ConversationDto> {
    const participants: ConversationParticipantDto[] = [];
    for (const pid of record.participantIds) {
      const user = await this.authRepo.findUserById(pid);
      if (user) {
        participants.push({
          userId: user.id,
          fullName: user.fullName,
          headline: user.headline,
          isTeacher: user.capabilities.teacher,
        });
      }
    }
    const course = record.courseId ? await this.courseRepo.findCourseById(record.courseId) : null;
    return {
      id: record.id,
      participantIds: [...record.participantIds],
      participants,
      courseId: record.courseId,
      ...(course ? { courseTitle: course.title } : {}),
      lastMessageAt: record.lastMessageAt.toISOString(),
      lastMessagePreview: record.lastMessagePreview,
      unreadCount: record.unreadCounts[viewerUserId] ?? 0,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  public async createMessage(input: {
    conversationId: string;
    senderId: string;
    body: string;
    recipientIds: string[];
  }): Promise<DirectMessageDto> {
    const now = new Date();
    const msg: StoredMessageRecord = {
      id: crypto.randomUUID(),
      conversationId: input.conversationId,
      senderId: input.senderId,
      body: input.body,
      readBy: [input.senderId],
      isDeleted: false,
      createdAt: now,
    };
    const list = this.messages.get(input.conversationId) ?? [];
    list.push(msg);
    this.messages.set(input.conversationId, list);

    const conv = this.conversations.get(input.conversationId);
    if (conv) {
      conv.lastMessageAt = now;
      conv.lastMessagePreview = input.body.slice(0, 140);
      conv.updatedAt = now;
      for (const rid of input.recipientIds) {
        conv.unreadCounts[rid] = (conv.unreadCounts[rid] ?? 0) + 1;
      }
    }

    const sender = await this.authRepo.findUserById(input.senderId);
    return {
      id: msg.id,
      conversationId: msg.conversationId,
      senderId: msg.senderId,
      ...(sender ? { senderName: sender.fullName } : {}),
      body: msg.body,
      readBy: [...msg.readBy],
      isDeleted: msg.isDeleted,
      createdAt: msg.createdAt.toISOString(),
    };
  }

  public async listMessages(conversationId: string): Promise<DirectMessageDto[]> {
    const list = this.messages.get(conversationId) ?? [];
    return Promise.all(
      list.map(async (msg) => {
        const sender = await this.authRepo.findUserById(msg.senderId);
        return {
          id: msg.id,
          conversationId: msg.conversationId,
          senderId: msg.senderId,
          ...(sender ? { senderName: sender.fullName } : {}),
          body: msg.isDeleted ? "[Message removed by moderator]" : msg.body,
          readBy: [...msg.readBy],
          isDeleted: msg.isDeleted,
          createdAt: msg.createdAt.toISOString(),
        };
      }),
    );
  }

  public async markConversationRead(conversationId: string, userId: string): Promise<void> {
    const conv = this.conversations.get(conversationId);
    if (conv) {
      conv.unreadCounts[userId] = 0;
    }
    const list = this.messages.get(conversationId) ?? [];
    for (const msg of list) {
      if (!msg.readBy.includes(userId)) {
        msg.readBy.push(userId);
      }
    }
  }

  public async findMessageById(messageId: string): Promise<StoredMessageRecord | null> {
    for (const list of this.messages.values()) {
      const found = list.find((m) => m.id === messageId);
      if (found) return found;
    }
    return null;
  }

  public async hideMessage(messageId: string): Promise<void> {
    for (const list of this.messages.values()) {
      const found = list.find((m) => m.id === messageId);
      if (found) found.isDeleted = true;
    }
  }

  private async enrichDiscussion(
    thread: StoredDiscussionThreadRecord,
  ): Promise<DiscussionThreadDto> {
    const author = await this.authRepo.findUserById(thread.authorId);
    const replies: DiscussionReplyDto[] = await Promise.all(
      thread.replies.map(async (r) => {
        const replyAuthor = await this.authRepo.findUserById(r.authorId);
        return {
          replyId: r.replyId,
          authorId: r.authorId,
          ...(replyAuthor ? { authorName: replyAuthor.fullName } : {}),
          authorRoleBadge: r.authorRoleBadge,
          body: r.body,
          isInstructorAnswer: r.isInstructorAnswer,
          createdAt: r.createdAt.toISOString(),
        };
      }),
    );
    return {
      id: thread.id,
      courseId: thread.courseId,
      lessonId: thread.lessonId,
      authorId: thread.authorId,
      ...(author ? { authorName: author.fullName } : {}),
      authorRoleBadge: thread.authorRoleBadge,
      title: thread.title,
      body: thread.body,
      isPinned: thread.isPinned,
      isLocked: thread.isLocked,
      replies,
      createdAt: thread.createdAt.toISOString(),
      updatedAt: thread.updatedAt.toISOString(),
    };
  }

  public async createDiscussionThread(input: {
    courseId: string;
    lessonId: string | null;
    authorId: string;
    authorRoleBadge: DiscussionAuthorBadge;
    title: string;
    body: string;
    isPinned?: boolean;
  }): Promise<DiscussionThreadDto> {
    const now = new Date();
    const record: StoredDiscussionThreadRecord = {
      id: crypto.randomUUID(),
      courseId: input.courseId,
      lessonId: input.lessonId,
      authorId: input.authorId,
      authorRoleBadge: input.authorRoleBadge,
      title: input.title,
      body: input.body,
      isPinned: Boolean(input.isPinned),
      isLocked: false,
      isHidden: false,
      replies: [],
      createdAt: now,
      updatedAt: now,
    };
    this.discussions.set(record.id, record);
    return this.enrichDiscussion(record);
  }

  public async findDiscussionThreadById(
    threadId: string,
  ): Promise<StoredDiscussionThreadRecord | null> {
    return this.discussions.get(threadId) ?? null;
  }

  public async listCourseDiscussions(courseId: string): Promise<DiscussionThreadDto[]> {
    const filtered = [...this.discussions.values()]
      .filter((t) => t.courseId === courseId && !t.isHidden)
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAt.getTime() - a.updatedAt.getTime();
      });
    return Promise.all(filtered.map((t) => this.enrichDiscussion(t)));
  }

  public async addDiscussionReply(input: {
    threadId: string;
    authorId: string;
    authorRoleBadge: DiscussionAuthorBadge;
    body: string;
    isInstructorAnswer: boolean;
  }): Promise<DiscussionThreadDto | null> {
    const thread = this.discussions.get(input.threadId);
    if (!thread) return null;
    const now = new Date();
    thread.replies.push({
      replyId: crypto.randomUUID(),
      authorId: input.authorId,
      authorRoleBadge: input.authorRoleBadge,
      body: input.body,
      isInstructorAnswer: input.isInstructorAnswer,
      createdAt: now,
    });
    thread.updatedAt = now;
    return this.enrichDiscussion(thread);
  }

  public async hideDiscussionThread(threadId: string): Promise<void> {
    const thread = this.discussions.get(threadId);
    if (thread) thread.isHidden = true;
  }

  private async recalculateInMemoryRatings(
    courseId: string,
  ): Promise<{ ratingAverage: number; ratingCount: number }> {
    const visible = [...this.reviews.values()].filter(
      (r) => r.courseId === courseId && !r.isHidden,
    );
    const ratingCount = visible.length;
    const ratingAverage =
      ratingCount > 0
        ? Number((visible.reduce((sum, r) => sum + r.rating, 0) / ratingCount).toFixed(2))
        : 0;
    await this.courseRepo.updateCourseRatingStats(courseId, ratingAverage, ratingCount);
    return { ratingAverage, ratingCount };
  }

  public async upsertReview(input: {
    courseId: string;
    userId: string;
    rating: number;
    title: string;
    comment: string;
  }): Promise<{ review: CourseReviewDto; ratingAverage: number; ratingCount: number }> {
    const now = new Date();
    let existing: StoredCourseReviewRecord | undefined;
    for (const r of this.reviews.values()) {
      if (r.courseId === input.courseId && r.userId === input.userId) {
        existing = r;
        break;
      }
    }

    const record: StoredCourseReviewRecord = existing
      ? {
          ...existing,
          rating: input.rating,
          title: input.title,
          comment: input.comment,
          isHidden: false,
          updatedAt: now,
        }
      : {
          id: crypto.randomUUID(),
          courseId: input.courseId,
          userId: input.userId,
          rating: input.rating,
          title: input.title,
          comment: input.comment,
          isHidden: false,
          createdAt: now,
          updatedAt: now,
        };
    this.reviews.set(record.id, record);

    const stats = await this.recalculateInMemoryRatings(input.courseId);
    const user = await this.authRepo.findUserById(input.userId);
    return {
      review: {
        id: record.id,
        courseId: record.courseId,
        userId: record.userId,
        reviewerName: user?.fullName ?? "Verified Learner",
        rating: record.rating,
        title: record.title,
        comment: record.comment,
        isHidden: record.isHidden,
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString(),
      },
      ...stats,
    };
  }

  public async listCourseReviews(courseId: string): Promise<CourseReviewDto[]> {
    const filtered = [...this.reviews.values()]
      .filter((r) => r.courseId === courseId && !r.isHidden)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    return Promise.all(
      filtered.map(async (r) => {
        const user = await this.authRepo.findUserById(r.userId);
        return {
          id: r.id,
          courseId: r.courseId,
          userId: r.userId,
          reviewerName: user?.fullName ?? "Verified Learner",
          rating: r.rating,
          title: r.title,
          comment: r.comment,
          isHidden: r.isHidden,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        };
      }),
    );
  }

  public async findReviewById(reviewId: string): Promise<StoredCourseReviewRecord | null> {
    return this.reviews.get(reviewId) ?? null;
  }

  public async hideReview(
    reviewId: string,
  ): Promise<{ courseId: string; ratingAverage: number; ratingCount: number } | null> {
    const existing = this.reviews.get(reviewId);
    if (!existing) return null;
    existing.isHidden = true;
    existing.updatedAt = new Date();
    const stats = await this.recalculateInMemoryRatings(existing.courseId);
    return { courseId: existing.courseId, ...stats };
  }

  public async createNotifications(
    items: Array<{
      userId: string;
      type: NotificationType;
      title: string;
      body: string;
      link: string;
    }>,
  ): Promise<NotificationDto[]> {
    const now = new Date().toISOString();
    const created = items.map((item) => ({
      id: crypto.randomUUID(),
      userId: item.userId,
      type: item.type,
      title: item.title,
      body: item.body,
      link: item.link,
      isRead: false,
      createdAt: now,
    }));
    this.notifications.unshift(...created);
    return created;
  }

  public async listUserNotifications(userId: string): Promise<{
    notifications: NotificationDto[];
    unreadCount: number;
  }> {
    const filtered = this.notifications.filter((n) => n.userId === userId);
    return {
      notifications: filtered,
      unreadCount: filtered.filter((n) => !n.isRead).length,
    };
  }

  public async markNotificationRead(
    notificationId: string,
    userId: string,
  ): Promise<NotificationDto | null> {
    const found = this.notifications.find((n) => n.id === notificationId && n.userId === userId);
    if (!found) return null;
    found.isRead = true;
    return { ...found };
  }

  public async markAllNotificationsRead(userId: string): Promise<void> {
    for (const item of this.notifications) {
      if (item.userId === userId) item.isRead = true;
    }
  }

  public async createCommunityReport(input: {
    reporterId: string;
    targetType: CommunityReportTargetType;
    targetId: string;
    reason: string;
    details: string;
  }): Promise<CommunityReportDto> {
    const now = new Date().toISOString();
    const dto: CommunityReportDto = {
      id: crypto.randomUUID(),
      reporterId: input.reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      details: input.details,
      status: "open",
      resolvedBy: null,
      resolutionNotes: "",
      createdAt: now,
      updatedAt: now,
    };
    this.reports.set(dto.id, dto);
    return { ...dto };
  }

  public async findCommunityReportById(reportId: string): Promise<CommunityReportDto | null> {
    return this.reports.get(reportId) ?? null;
  }

  public async listCommunityReports(): Promise<CommunityReportDto[]> {
    return [...this.reports.values()];
  }

  public async resolveCommunityReport(input: {
    reportId: string;
    resolvedBy: string;
    status: CommunityReportStatus;
    resolutionNotes: string;
  }): Promise<CommunityReportDto | null> {
    const existing = this.reports.get(input.reportId);
    if (!existing) return null;
    const updated: CommunityReportDto = {
      ...existing,
      status: input.status,
      resolvedBy: input.resolvedBy,
      resolutionNotes: input.resolutionNotes,
      updatedAt: new Date().toISOString(),
    };
    this.reports.set(input.reportId, updated);
    return { ...updated };
  }
}
