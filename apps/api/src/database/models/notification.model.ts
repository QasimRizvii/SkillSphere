import type { NotificationType } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface NotificationDocument {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedNotificationDocument = HydratedDocument<NotificationDocument>;

const notificationSchema = new Schema<NotificationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: [
        "live_session_scheduled",
        "live_session_starting",
        "new_message",
        "discussion_reply",
        "announcement",
        "moderation",
        "learning",
        "certificate",
        "billing",
        "security",
        "support",
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, required: true, trim: true, maxlength: 500 },
    link: { type: String, trim: true, maxlength: 300, default: "/dashboard" },
    isRead: { type: Boolean, required: true, default: false },
  },
  {
    collection: "notifications",
    timestamps: true,
  },
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const NotificationModel: Model<NotificationDocument> =
  (mongoose.models.Notification as Model<NotificationDocument> | undefined) ??
  mongoose.model<NotificationDocument>("Notification", notificationSchema);
