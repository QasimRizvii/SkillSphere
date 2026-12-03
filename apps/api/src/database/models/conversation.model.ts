import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface ConversationDocument {
  participantIds: Types.ObjectId[];
  participantKey: string;
  courseId: Types.ObjectId | null;
  lastMessageAt: Date;
  lastMessagePreview: string;
  unreadCounts: Map<string, number>;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedConversationDocument = HydratedDocument<ConversationDocument>;

const conversationSchema = new Schema<ConversationDocument>(
  {
    participantIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "User", required: true }],
      required: true,
      index: true,
    },
    participantKey: { type: String, required: true, unique: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", default: null },
    lastMessageAt: { type: Date, required: true, default: () => new Date(), index: true },
    lastMessagePreview: { type: String, trim: true, maxlength: 240, default: "" },
    unreadCounts: { type: Map, of: Number, default: {} },
  },
  {
    collection: "conversations",
    timestamps: true,
  },
);

export const ConversationModel: Model<ConversationDocument> =
  (mongoose.models.Conversation as Model<ConversationDocument> | undefined) ??
  mongoose.model<ConversationDocument>("Conversation", conversationSchema);
