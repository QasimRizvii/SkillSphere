import type {
  AdminCommunityReportsApiResponse,
  CommunityReportApiResponse,
  ConversationApiResponse,
  ConversationMessagesApiResponse,
  ConversationsListApiResponse,
  CourseReviewApiResponse,
  CourseReviewsApiResponse,
  DirectMessageApiResponse,
  DiscussionsListApiResponse,
  DiscussionThreadApiResponse,
  LiveAttendanceApiResponse,
  LiveJoinApiResponse,
  LiveRegistrationApiResponse,
  LiveSessionApiResponse,
  LiveSessionsListApiResponse,
  NotificationReadApiResponse,
  NotificationsListApiResponse,
} from "@skillsphere/api-contracts";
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
  UpdateLiveSessionStatusInput,
  UpsertCourseReviewInput,
} from "@skillsphere/validation";
import { apiClient } from "@/services/apiClient";

export async function listLiveSessions(
  query?: Partial<LiveSessionListQuery>,
): Promise<LiveSessionDto[]> {
  const response = await apiClient.get<LiveSessionsListApiResponse>("/live-sessions", {
    params: query,
  });
  return response.data.data?.sessions ?? [];
}

export async function listTeacherLiveSessions(): Promise<LiveSessionDto[]> {
  const response = await apiClient.get<LiveSessionsListApiResponse>("/teacher/live-sessions");
  return response.data.data?.sessions ?? [];
}

export async function createTeacherLiveSession(
  input: CreateLiveSessionInput,
): Promise<LiveSessionDto> {
  const response = await apiClient.post<LiveSessionApiResponse>("/teacher/live-sessions", input);
  if (!response.data.data?.session) {
    throw new Error("Live session response was empty");
  }
  return response.data.data.session;
}

export async function updateTeacherLiveSessionStatus(
  sessionId: string,
  input: UpdateLiveSessionStatusInput,
): Promise<LiveSessionDto> {
  const response = await apiClient.post<LiveSessionApiResponse>(
    `/teacher/live-sessions/${sessionId}/status`,
    input,
  );
  if (!response.data.data?.session) {
    throw new Error("Live session status response was empty");
  }
  return response.data.data.session;
}

export async function getTeacherLiveAttendance(sessionId: string): Promise<LiveAttendanceDto[]> {
  const response = await apiClient.get<LiveAttendanceApiResponse>(
    `/teacher/live-sessions/${sessionId}/attendance`,
  );
  return response.data.data?.attendees ?? [];
}

export async function registerForLiveSession(sessionId: string): Promise<LiveRegistrationDto> {
  const response = await apiClient.post<LiveRegistrationApiResponse>(
    `/live-sessions/${sessionId}/register`,
    {},
  );
  if (!response.data.data?.registration) {
    throw new Error("Live registration response was empty");
  }
  return response.data.data.registration;
}

export async function cancelLiveRegistration(sessionId: string): Promise<LiveRegistrationDto> {
  const response = await apiClient.delete<LiveRegistrationApiResponse>(
    `/live-sessions/${sessionId}/register`,
  );
  if (!response.data.data?.registration) {
    throw new Error("Live registration cancellation response was empty");
  }
  return response.data.data.registration;
}

export async function joinLiveSession(sessionId: string): Promise<LiveSessionJoinPayloadDto> {
  const response = await apiClient.post<LiveJoinApiResponse>(
    `/live-sessions/${sessionId}/join`,
    {},
  );
  if (!response.data.data) {
    throw new Error("Live join response was empty");
  }
  return response.data.data;
}

export async function listConversations(): Promise<ConversationDto[]> {
  const response = await apiClient.get<ConversationsListApiResponse>("/conversations");
  return response.data.data?.conversations ?? [];
}

export async function openConversation(
  input: CreateConversationInput,
): Promise<{ conversation: ConversationDto; messages: DirectMessageDto[] }> {
  const response = await apiClient.post<ConversationMessagesApiResponse>("/conversations", input);
  if (!response.data.data) {
    throw new Error("Conversation response was empty");
  }
  return response.data.data;
}

export async function getConversationMessages(
  conversationId: string,
): Promise<{ conversation: ConversationDto; messages: DirectMessageDto[] }> {
  const response = await apiClient.get<ConversationMessagesApiResponse>(
    `/conversations/${conversationId}/messages`,
  );
  if (!response.data.data) {
    throw new Error("Messages response was empty");
  }
  return response.data.data;
}

export async function sendConversationMessage(
  conversationId: string,
  body: string,
): Promise<DirectMessageDto> {
  const response = await apiClient.post<DirectMessageApiResponse>(
    `/conversations/${conversationId}/messages`,
    { body },
  );
  if (!response.data.data?.message) {
    throw new Error("Sent message response was empty");
  }
  return response.data.data.message;
}

export async function markConversationRead(conversationId: string): Promise<void> {
  await apiClient.patch<ConversationApiResponse>(`/conversations/${conversationId}/read`, {});
}

export async function listCourseDiscussions(courseId: string): Promise<DiscussionThreadDto[]> {
  const response = await apiClient.get<DiscussionsListApiResponse>(
    `/courses/${courseId}/discussions`,
  );
  return response.data.data?.threads ?? [];
}

export async function createCourseDiscussion(
  courseId: string,
  input: CreateDiscussionThreadInput,
): Promise<DiscussionThreadDto> {
  const response = await apiClient.post<DiscussionThreadApiResponse>(
    `/courses/${courseId}/discussions`,
    input,
  );
  if (!response.data.data?.thread) {
    throw new Error("Discussion thread response was empty");
  }
  return response.data.data.thread;
}

export async function replyToCourseDiscussion(
  courseId: string,
  threadId: string,
  input: CreateDiscussionReplyInput,
): Promise<DiscussionThreadDto> {
  const response = await apiClient.post<DiscussionThreadApiResponse>(
    `/courses/${courseId}/discussions/${threadId}/replies`,
    input,
  );
  if (!response.data.data?.thread) {
    throw new Error("Discussion reply response was empty");
  }
  return response.data.data.thread;
}

export async function postTeacherCourseAnnouncement(
  courseId: string,
  input: CreateAnnouncementInput,
): Promise<DiscussionThreadDto> {
  const response = await apiClient.post<DiscussionThreadApiResponse>(
    `/teacher/courses/${courseId}/announcements`,
    input,
  );
  if (!response.data.data?.thread) {
    throw new Error("Announcement response was empty");
  }
  return response.data.data.thread;
}

export async function listCourseReviews(courseIdOrSlug: string): Promise<{
  reviews: CourseReviewDto[];
  summary: CourseReviewSummaryDto;
}> {
  const response = await apiClient.get<CourseReviewsApiResponse>(
    `/courses/${courseIdOrSlug}/reviews`,
  );
  return (
    response.data.data ?? {
      reviews: [],
      summary: { ratingAverage: 0, ratingCount: 0, recentReviews: [] },
    }
  );
}

export async function upsertCourseReview(
  courseIdOrSlug: string,
  input: UpsertCourseReviewInput,
): Promise<{ review: CourseReviewDto; summary: CourseReviewSummaryDto }> {
  const response = await apiClient.post<CourseReviewApiResponse>(
    `/courses/${courseIdOrSlug}/reviews`,
    input,
  );
  if (!response.data.data) {
    throw new Error("Course review response was empty");
  }
  return response.data.data;
}

export async function listNotifications(): Promise<{
  notifications: NotificationDto[];
  unreadCount: number;
}> {
  const response = await apiClient.get<NotificationsListApiResponse>("/notifications");
  return response.data.data ?? { notifications: [], unreadCount: 0 };
}

export async function markNotificationRead(id: string): Promise<NotificationDto> {
  const response = await apiClient.patch<NotificationReadApiResponse>(
    `/notifications/${id}/read`,
    {},
  );
  if (!response.data.data?.notification) {
    throw new Error("Notification update failed");
  }
  return response.data.data.notification;
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiClient.patch("/notifications/read-all", {});
}

export async function submitCommunityReport(
  input: CreateCommunityReportInput,
): Promise<CommunityReportDto> {
  const response = await apiClient.post<CommunityReportApiResponse>("/community/reports", input);
  if (!response.data.data?.report) {
    throw new Error("Report submission response was empty");
  }
  return response.data.data.report;
}

export async function listAdminCommunityReports(): Promise<CommunityReportDto[]> {
  const response = await apiClient.get<AdminCommunityReportsApiResponse>(
    "/admin/community-reports",
  );
  return response.data.data?.reports ?? [];
}

export async function resolveAdminCommunityReport(
  reportId: string,
  input: ResolveCommunityReportInput,
): Promise<CommunityReportDto> {
  const response = await apiClient.patch<CommunityReportApiResponse>(
    `/admin/community-reports/${reportId}`,
    input,
  );
  if (!response.data.data?.report) {
    throw new Error("Community moderation response was empty");
  }
  return response.data.data.report;
}
