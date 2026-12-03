import { describe, expect, it } from "vitest";
import {
  createCommunityReportSchema,
  createLiveSessionSchema,
  sendMessageSchema,
  upsertCourseReviewSchema,
} from "../community.js";

describe("M7 community & live validation schemas", () => {
  it("validates live sessions, messages, reviews, and rejects unknown escalation fields", () => {
    const validSession = createLiveSessionSchema.safeParse({
      title: "Architecture Q&A Live Office Hours",
      description: "Interactive walkthrough of real-time messaging and WebSockets.",
      scheduledStartAt: new Date(Date.now() + 3600_000).toISOString(),
      durationMinutes: 45,
      maxSeats: 30,
      accessMode: "public_free",
    });
    expect(validSession.success).toBe(true);

    const invalidMessage = sendMessageSchema.safeParse({
      body: "Hi",
      senderId: "spoofed-id",
    });
    expect(invalidMessage.success).toBe(false);

    const validReview = upsertCourseReviewSchema.safeParse({
      rating: 5,
      title: "Clear architecture patterns",
      comment: "Practical examples with strict validation and tests.",
    });
    expect(validReview.success).toBe(true);

    const invalidReport = createCommunityReportSchema.safeParse({
      targetType: "review",
      targetId: "rev-1",
      reason: "spam",
      status: "resolved",
    });
    expect(invalidReport.success).toBe(false);
  });
});
