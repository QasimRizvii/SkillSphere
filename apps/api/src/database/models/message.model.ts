import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface DirectMessageDocument {
  conversationId: Types.ObjectId;
  senderId: Types.ObjectId;
  body: string;
  readBy: string[];
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedDirectMessageDocument = HydratedDocument<DirectMessageDocument>;

const messageSchema = new Schema<DirectMessageDocument>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    readBy: { type: [String], default: [] },
    isDeleted: { type: Boolean, required: true, default: false },
  },
  {
    collection: "messages",
    timestamps: true,
  },
);

messageSchema.index({ conversationId: 1, createdAt: -1 });

export const MessageModel: Model<DirectMessageDocument> =
  (mongoose.models.Message as Model<DirectMessageDocument> | undefined) ??
  mongoose.model<DirectMessageDocument>("Message", messageSchema);
