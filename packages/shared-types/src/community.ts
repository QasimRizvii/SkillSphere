export type LiveSessionStatus = "scheduled" | "live" | "ended" | "cancelled";

export type LiveSessionAccessMode = "enrolled_only" | "public_free";

export type LiveAttendanceStatus = "registered" | "attended" | "cancelled";

export interface LiveRegistrationDto {
  sessionId: string;
  userId: string;
  status: LiveAttendanceStatus;
  registeredAt: string;
  joinedAt: string | null;
}

export interface LiveAttendanceDto {
  userId: string;
  fullName: string;
  registeredAt: string;
  joinedAt: string | null;
  leftAt: string | null;
  status: LiveAttendanceStatus;
}

export interface LiveSessionDto {
  id: string;
  teacherId: string;
  teacherName?: string;
  courseId: string | null;
  courseTitle?: string;
  title: string;
  description: string;
  scheduledStartAt: string;
  durationMinutes: number;
  maxSeats: number;
  registeredCount: number;
  accessMode: LiveSessionAccessMode;
  status: LiveSessionStatus;
  providerName: string;
  recordingUrl: string | null;
  isRegistered?: boolean;
  isAttended?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LiveSessionJoinPayloadDto {
  session: LiveSessionDto;
  joinUrl: string;
  providerName: string;
  externalRoomId: string;
  attendeeStatus: LiveAttendanceStatus;
}

export interface ConversationParticipantDto {
  userId: string;
  fullName: string;
  headline?: string;
  isTeacher?: boolean;
}

export interface ConversationDto {
  id: string;
  participantIds: string[];
  participants?: ConversationParticipantDto[];
  courseId: string | null;
  courseTitle?: string;
  lastMessageAt: string;
  lastMessagePreview: string;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DirectMessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  senderName?: string;
  body: string;
  readBy: string[];
  isDeleted: boolean;
  createdAt: string;
}

export type DiscussionAuthorBadge = "learner" | "instructor";

export interface DiscussionReplyDto {
  replyId: string;
  authorId: string;
  authorName?: string;
  authorRoleBadge: DiscussionAuthorBadge;
  body: string;
  isInstructorAnswer: boolean;
  createdAt: string;
}

export interface DiscussionThreadDto {
  id: string;
  courseId: string;
  lessonId: string | null;
  authorId: string;
  authorName?: string;
  authorRoleBadge: DiscussionAuthorBadge;
  title: string;
  body: string;
  isPinned: boolean;
  isLocked: boolean;
  replies: DiscussionReplyDto[];
  createdAt: string;
  updatedAt: string;
}

export interface CourseReviewDto {
  id: string;
  courseId: string;
  userId: string;
  reviewerName: string;
  rating: number;
  title: string;
  comment: string;
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | "live_session_scheduled"
  | "live_session_starting"
  | "new_message"
  | "discussion_reply"
  | "announcement"
  | "moderation"
  | "learning"
  | "certificate"
  | "billing"
  | "security"
  | "support";

export interface NotificationDto {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}

export type CommunityReportTargetType = "message" | "discussion" | "review";

export type CommunityReportStatus = "open" | "resolved" | "dismissed";

export interface CommunityReportDto {
  id: string;
  reporterId: string;
  targetType: CommunityReportTargetType;
  targetId: string;
  reason: string;
  details: string;
  status: CommunityReportStatus;
  resolvedBy: string | null;
  resolutionNotes: string;
  createdAt: string;
  updatedAt: string;
}
