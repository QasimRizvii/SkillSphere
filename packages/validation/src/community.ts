import { z } from "zod";

export const liveSessionAccessModeSchema = z.enum(["enrolled_only", "public_free"]);
export const liveSessionStatusSchema = z.enum(["scheduled", "live", "ended", "cancelled"]);

export const createLiveSessionSchema = z
  .object({
    title: z.string().trim().min(4, "Session title must be at least 4 characters").max(160),
    description: z.string().trim().min(10, "Provide a brief session overview").max(2000),
    courseId: z.string().trim().max(80).nullable().optional().default(null),
    scheduledStartAt: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid scheduled start timestamp"),
    durationMinutes: z.coerce.number().int().min(10).max(360).default(60),
    maxSeats: z.coerce.number().int().min(1).max(500).default(50),
    accessMode: liveSessionAccessModeSchema.default("public_free"),
  })
  .strict();

export const updateLiveSessionSchema = z
  .object({
    title: z.string().trim().min(4).max(160).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    scheduledStartAt: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid scheduled start timestamp")
      .optional(),
    durationMinutes: z.coerce.number().int().min(10).max(360).optional(),
    maxSeats: z.coerce.number().int().min(1).max(500).optional(),
    accessMode: liveSessionAccessModeSchema.optional(),
    recordingUrl: z.string().trim().url("Recording URL must be a valid URL").nullable().optional(),
  })
  .strict();

export const updateLiveSessionStatusSchema = z
  .object({
    status: liveSessionStatusSchema,
    recordingUrl: z.string().trim().url("Recording URL must be a valid URL").nullable().optional(),
  })
  .strict();

export const liveSessionListQuerySchema = z
  .object({
    filter: z.enum(["all", "enrolled", "public_free", "mine"]).optional().default("all"),
    status: z.enum(["all", "scheduled", "live", "ended"]).optional().default("all"),
  })
  .strict();

export const createConversationSchema = z
  .object({
    recipientId: z.string().trim().min(1, "Recipient user ID is required").max(80),
    courseId: z.string().trim().max(80).nullable().optional().default(null),
    initialMessage: z.string().trim().min(1).max(2000).optional(),
  })
  .strict();

export const sendMessageSchema = z
  .object({
    body: z.string().trim().min(1, "Message cannot be empty").max(2000),
  })
  .strict();

export const socketSendMessageSchema = z
  .object({
    conversationId: z.string().trim().min(1).max(80),
    body: z.string().trim().min(1).max(2000),
  })
  .strict();

export const createDiscussionThreadSchema = z
  .object({
    lessonId: z.string().trim().max(80).nullable().optional().default(null),
    title: z.string().trim().min(4, "Thread title must be at least 4 characters").max(160),
    body: z.string().trim().min(5, "Thread body must be at least 5 characters").max(3000),
  })
  .strict();

export const createDiscussionReplySchema = z
  .object({
    body: z.string().trim().min(2, "Reply cannot be empty").max(2000),
    isInstructorAnswer: z.boolean().optional().default(false),
  })
  .strict();

export const createAnnouncementSchema = z
  .object({
    title: z.string().trim().min(4, "Announcement title is required").max(160),
    body: z.string().trim().min(8, "Announcement details are required").max(3000),
  })
  .strict();

export const upsertCourseReviewSchema = z
  .object({
    rating: z.coerce.number().int().min(1).max(5),
    title: z.string().trim().min(3, "Review headline is required").max(120),
    comment: z
      .string()
      .trim()
      .min(10, "Share a concise review of at least 10 characters")
      .max(1500),
  })
  .strict();

export const createCommunityReportSchema = z
  .object({
    targetType: z.enum(["message", "discussion", "review"]),
    targetId: z.string().trim().min(1).max(80),
    reason: z.string().trim().min(3, "Reason is required").max(120),
    details: z.string().trim().max(1000).optional().default(""),
  })
  .strict();

export const resolveCommunityReportSchema = z
  .object({
    action: z.enum(["hide_target", "resolve", "dismiss"]),
    resolutionNotes: z.string().trim().max(500).optional().default(""),
  })
  .strict();

export type CreateLiveSessionInput = z.infer<typeof createLiveSessionSchema>;
export type UpdateLiveSessionInput = z.infer<typeof updateLiveSessionSchema>;
export type UpdateLiveSessionStatusInput = z.infer<typeof updateLiveSessionStatusSchema>;
export type LiveSessionListQuery = z.infer<typeof liveSessionListQuerySchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type SocketSendMessageInput = z.infer<typeof socketSendMessageSchema>;
export type CreateDiscussionThreadInput = z.infer<typeof createDiscussionThreadSchema>;
export type CreateDiscussionReplyInput = z.infer<typeof createDiscussionReplySchema>;
export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
export type UpsertCourseReviewInput = z.infer<typeof upsertCourseReviewSchema>;
export type CreateCommunityReportInput = z.infer<typeof createCommunityReportSchema>;
export type ResolveCommunityReportInput = z.infer<typeof resolveCommunityReportSchema>;
