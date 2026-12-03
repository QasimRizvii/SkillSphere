import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import {
  CommunityReportModel,
  ConversationModel,
  CourseDiscussionModel,
  LiveSessionModel,
  MessageModel,
  NotificationModel,
  ReviewModel,
} from "../database/models/index.js";

describe("M7 Mongoose Live Sessions, Messaging, Discussions, Reviews & Notifications Schemas", () => {
  it("enforces defaults, constraints, and indexes across M7 models", () => {
    const teacherId = new mongoose.Types.ObjectId();
    const learnerId = new mongoose.Types.ObjectId();
    const courseId = new mongoose.Types.ObjectId();

    const session = new LiveSessionModel({
      teacherId,
      courseId,
      title: "Live TypeScript Debugging Workshop",
      description: "Walkthrough of Socket.IO rooms and typed APIs.",
      scheduledStartAt: new Date(Date.now() + 3_600_000),
      durationMinutes: 60,
      maxSeats: 30,
      accessMode: "enrolled_only",
      providerName: "sandbox",
      externalRoomId: "ss-debug-1234",
      joinUrl: "https://meet.skillsphere.local/rooms/ss-debug-1234",
    });
    expect(session.validateSync()).toBeUndefined();
    expect(session.status).toBe("scheduled");
    expect(session.registeredCount).toBe(0);
    expect(LiveSessionModel.schema.path("joinUrl").options.select).toBe(false);

    const conv = new ConversationModel({
      participantIds: [learnerId, teacherId],
      participantKey: `${learnerId.toString()}:${teacherId.toString()}`,
    });
    expect(conv.validateSync()).toBeUndefined();

    const message = new MessageModel({
      conversationId: conv._id,
      senderId: learnerId,
      body: "Hello instructor, quick question on module 2.",
    });
    expect(message.validateSync()).toBeUndefined();
    expect(message.isDeleted).toBe(false);

    const thread = new CourseDiscussionModel({
      courseId,
      authorId: learnerId,
      authorRoleBadge: "learner",
      title: "How should we structure Socket rooms?",
      body: "Wondering about per-user vs per-conversation room joins.",
    });
    expect(thread.validateSync()).toBeUndefined();

    const review = new ReviewModel({
      courseId,
      userId: learnerId,
      rating: 5,
      title: "Practical and clear",
      comment: "Loved how clean the backend architecture is.",
    });
    expect(review.validateSync()).toBeUndefined();
    expect(
      ReviewModel.schema
        .indexes()
        .some(([f, opts]) => f.courseId === 1 && f.userId === 1 && opts?.unique),
    ).toBe(true);

    const notification = new NotificationModel({
      userId: learnerId,
      type: "announcement",
      title: "New Live Workshop",
      body: "Join us Friday at 6 PM.",
    });
    expect(notification.validateSync()).toBeUndefined();
    expect(notification.isRead).toBe(false);

    const report = new CommunityReportModel({
      reporterId: learnerId,
      targetType: "review",
      targetId: review._id.toString(),
      reason: "spam",
    });
    expect(report.validateSync()).toBeUndefined();
    expect(report.status).toBe("open");
  });
});
