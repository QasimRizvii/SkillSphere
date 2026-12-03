import type {
  LiveAttendanceStatus,
  LiveSessionAccessMode,
  LiveSessionStatus,
} from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface EmbeddedLiveAttendee {
  userId: Types.ObjectId;
  registeredAt: Date;
  joinedAt: Date | null;
  leftAt: Date | null;
  status: LiveAttendanceStatus;
}

export interface LiveSessionDocument {
  teacherId: Types.ObjectId;
  courseId: Types.ObjectId | null;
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
  attendees: EmbeddedLiveAttendee[];
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedLiveSessionDocument = HydratedDocument<LiveSessionDocument>;

const attendeeSchema = new Schema<EmbeddedLiveAttendee>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    registeredAt: { type: Date, required: true },
    joinedAt: { type: Date, default: null },
    leftAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["registered", "attended", "cancelled"],
      required: true,
      default: "registered",
    },
  },
  { _id: false },
);

const liveSessionSchema = new Schema<LiveSessionDocument>(
  {
    teacherId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", default: null },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    scheduledStartAt: { type: Date, required: true, index: true },
    durationMinutes: { type: Number, required: true, min: 10, max: 360 },
    maxSeats: { type: Number, required: true, min: 1, max: 500 },
    registeredCount: { type: Number, required: true, min: 0, default: 0 },
    accessMode: {
      type: String,
      enum: ["enrolled_only", "public_free"],
      required: true,
      default: "public_free",
    },
    status: {
      type: String,
      enum: ["scheduled", "live", "ended", "cancelled"],
      required: true,
      default: "scheduled",
    },
    providerName: { type: String, required: true, trim: true, maxlength: 60 },
    externalRoomId: { type: String, required: true, trim: true, maxlength: 120 },
    joinUrl: { type: String, required: true, select: false },
    recordingUrl: { type: String, default: null },
    attendees: { type: [attendeeSchema], default: [] },
  },
  {
    collection: "liveSessions",
    timestamps: true,
  },
);

liveSessionSchema.index({ status: 1, scheduledStartAt: 1 });
liveSessionSchema.index({ teacherId: 1, scheduledStartAt: -1 });
liveSessionSchema.index({ courseId: 1, scheduledStartAt: 1 });

export const LiveSessionModel: Model<LiveSessionDocument> =
  (mongoose.models.LiveSession as Model<LiveSessionDocument> | undefined) ??
  mongoose.model<LiveSessionDocument>("LiveSession", liveSessionSchema);
