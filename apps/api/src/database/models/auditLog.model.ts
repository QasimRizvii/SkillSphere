import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface AuditLogDocument {
  actorId: Types.ObjectId;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export type HydratedAuditLogDocument = HydratedDocument<AuditLogDocument>;

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    action: { type: String, required: true, trim: true, maxlength: 120 },
    targetType: { type: String, required: true, trim: true, maxlength: 80 },
    targetId: { type: String, required: true, trim: true, maxlength: 120 },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    collection: "auditLogs",
    timestamps: { createdAt: true, updatedAt: false },
  },
);

auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

export const AuditLogModel: Model<AuditLogDocument> =
  (mongoose.models.AuditLog as Model<AuditLogDocument> | undefined) ??
  mongoose.model<AuditLogDocument>("AuditLog", auditLogSchema);
