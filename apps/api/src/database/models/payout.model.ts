import type { CourseCurrency, TeacherPayoutStatus } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface PayoutDocument {
  teacherId: Types.ObjectId;
  amount: number;
  currency: CourseCurrency;
  status: TeacherPayoutStatus;
  payoutMethodSummary: string;
  payoutReference: string;
  processedBy: Types.ObjectId;
  notes: string;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedPayoutDocument = HydratedDocument<PayoutDocument>;

const payoutSchema = new Schema<PayoutDocument>(
  {
    teacherId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, enum: ["INR", "USD"], required: true, default: "INR" },
    status: {
      type: String,
      enum: ["pending", "processing", "paid", "failed"],
      required: true,
      default: "paid",
    },
    payoutMethodSummary: { type: String, required: true, trim: true, maxlength: 120 },
    payoutReference: { type: String, required: true, trim: true, maxlength: 120 },
    processedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    notes: { type: String, trim: true, maxlength: 400, default: "" },
    paidAt: { type: Date, default: null },
  },
  {
    collection: "payouts",
    timestamps: true,
  },
);

payoutSchema.index({ teacherId: 1, createdAt: -1 });

export const PayoutModel: Model<PayoutDocument> =
  (mongoose.models.Payout as Model<PayoutDocument> | undefined) ??
  mongoose.model<PayoutDocument>("Payout", payoutSchema);
