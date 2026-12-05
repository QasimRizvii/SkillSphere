import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface AuditLogDocument {
  actorId: Types.ObjectId | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  status: "success" | "denied" | "failure";
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export type HydratedAuditLogDocument = HydratedDocument<AuditLogDocument>;

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
      default: null,
      index: true,
    },
    actorEmail: { type: String, default: null, trim: true, maxlength: 254 },
    actorRole: { type: String, default: null, trim: true, maxlength: 40 },
    action: { type: String, required: true, trim: true, maxlength: 120, index: true },
    targetType: { type: String, required: true, trim: true, maxlength: 80 },
    targetId: { type: String, required: true, trim: true, maxlength: 120 },
    status: {
      type: String,
      enum: ["success", "denied", "failure"],
      default: "success",
      required: true,
      index: true,
    },
    ipAddress: { type: String, default: null, trim: true, maxlength: 128 },
    userAgent: { type: String, default: null, trim: true, maxlength: 512 },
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
