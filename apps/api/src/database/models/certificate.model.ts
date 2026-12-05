import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface CertificateDocument {
  certificateNumber: string;
  userId: Types.ObjectId;
  courseId: Types.ObjectId;
  enrollmentId: Types.ObjectId;
  learnerNameSnapshot: string;
  courseTitleSnapshot: string;
  instructorNameSnapshot: string;
  issuedAt: Date;
  isValid: boolean;
  revokedAt?: Date | null;
  revocationReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedCertificateDocument = HydratedDocument<CertificateDocument>;

const certificateSchema = new Schema<CertificateDocument>(
  {
    certificateNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      unique: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    enrollmentId: {
      type: Schema.Types.ObjectId,
      ref: "Enrollment",
      required: true,
      unique: true,
    },
    learnerNameSnapshot: { type: String, required: true, trim: true, maxlength: 120 },
    courseTitleSnapshot: { type: String, required: true, trim: true, maxlength: 160 },
    instructorNameSnapshot: { type: String, required: true, trim: true, maxlength: 120 },
    issuedAt: { type: Date, required: true, default: Date.now },
    isValid: { type: Boolean, required: true, default: true },
    revokedAt: { type: Date, default: null },
    revocationReason: { type: String, default: null, maxlength: 300 },
  },
  {
    collection: "certificates",
    timestamps: true,
  },
);

certificateSchema.index({ userId: 1, issuedAt: -1 });

export const CertificateModel: Model<CertificateDocument> =
  (mongoose.models.Certificate as Model<CertificateDocument> | undefined) ??
  mongoose.model<CertificateDocument>("Certificate", certificateSchema);
