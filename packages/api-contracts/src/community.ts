import type {
  ApiResponse,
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
import { API_V1_PREFIX } from "./health.js";

export const LIVE_SESSION_ENDPOINTS = {
  list: `${API_V1_PREFIX}/live-sessions`,
  register: (sessionId: string) => `${API_V1_PREFIX}/live-sessions/${sessionId}/register`,
  join: (sessionId: string) => `${API_V1_PREFIX}/live-sessions/${sessionId}/join`,
  teacherList: `${API_V1_PREFIX}/teacher/live-sessions`,
  teacherCreate: `${API_V1_PREFIX}/teacher/live-sessions`,
  teacherUpdate: (sessionId: string) => `${API_V1_PREFIX}/teacher/live-sessions/${sessionId}`,
  teacherStatus: (sessionId: string) =>
    `${API_V1_PREFIX}/teacher/live-sessions/${sessionId}/status`,
  teacherAttendance: (sessionId: string) =>
    `${API_V1_PREFIX}/teacher/live-sessions/${sessionId}/attendance`,
} as const;

export const COMMUNITY_ENDPOINTS = {
  conversations: `${API_V1_PREFIX}/conversations`,
  conversationMessages: (conversationId: string) =>
    `${API_V1_PREFIX}/conversations/${conversationId}/messages`,
  conversationRead: (conversationId: string) =>
    `${API_V1_PREFIX}/conversations/${conversationId}/read`,
  courseDiscussions: (courseId: string) => `${API_V1_PREFIX}/courses/${courseId}/discussions`,
  courseDiscussionReplies: (courseId: string, threadId: string) =>
    `${API_V1_PREFIX}/courses/${courseId}/discussions/${threadId}/replies`,
  teacherCourseAnnouncements: (courseId: string) =>
    `${API_V1_PREFIX}/teacher/courses/${courseId}/announcements`,
  courseReviews: (courseId: string) => `${API_V1_PREFIX}/courses/${courseId}/reviews`,
  notifications: `${API_V1_PREFIX}/notifications`,
  notificationsReadAll: `${API_V1_PREFIX}/notifications/read-all`,
  notificationRead: (id: string) => `${API_V1_PREFIX}/notifications/${id}/read`,
  communityReports: `${API_V1_PREFIX}/community/reports`,
  adminCommunityReports: `${API_V1_PREFIX}/admin/community-reports`,
  adminResolveCommunityReport: (reportId: string) =>
    `${API_V1_PREFIX}/admin/community-reports/${reportId}`,
} as const;

export type LiveSessionsListApiResponse = ApiResponse<{ sessions: LiveSessionDto[] }>;
export type LiveSessionApiResponse = ApiResponse<{ session: LiveSessionDto }>;
export type LiveRegistrationApiResponse = ApiResponse<{ registration: LiveRegistrationDto }>;
export type LiveJoinApiResponse = ApiResponse<LiveSessionJoinPayloadDto>;
export type LiveAttendanceApiResponse = ApiResponse<{ attendees: LiveAttendanceDto[] }>;

export type ConversationsListApiResponse = ApiResponse<{ conversations: ConversationDto[] }>;
export type ConversationApiResponse = ApiResponse<{ conversation: ConversationDto }>;
export type ConversationMessagesApiResponse = ApiResponse<{
  conversation: ConversationDto;
  messages: DirectMessageDto[];
}>;
export type DirectMessageApiResponse = ApiResponse<{ message: DirectMessageDto }>;

export type DiscussionsListApiResponse = ApiResponse<{ threads: DiscussionThreadDto[] }>;
export type DiscussionThreadApiResponse = ApiResponse<{ thread: DiscussionThreadDto }>;

export type CourseReviewsApiResponse = ApiResponse<{
  reviews: CourseReviewDto[];
  summary: CourseReviewSummaryDto;
}>;
export type CourseReviewApiResponse = ApiResponse<{
  review: CourseReviewDto;
  summary: CourseReviewSummaryDto;
}>;

export type NotificationsListApiResponse = ApiResponse<{
  notifications: NotificationDto[];
  unreadCount: number;
}>;
export type NotificationReadApiResponse = ApiResponse<{ notification: NotificationDto }>;

export type CommunityReportApiResponse = ApiResponse<{ report: CommunityReportDto }>;
export type AdminCommunityReportsApiResponse = ApiResponse<{ reports: CommunityReportDto[] }>;
