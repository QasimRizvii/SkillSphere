import type { CourseCurrency, PaymentGatewayMode, PaymentStatus } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface PaymentRefundRecord {
  refundId: string;
  amount: number;
  reason: string;
  status: "pending" | "processed" | "failed";
  createdAt: Date;
}

export interface PaymentDocument {
  invoiceNumber: string;
  userId: Types.ObjectId;
  itemType: "course_purchase" | "subscription";
  courseId: Types.ObjectId | null;
  planCode: "pro_monthly" | "pro_annual" | null;
  teacherId: Types.ObjectId | null;
  originalAmount: number;
  grossAmount: number;
  amountSubunits: number;
  discountAmount: number;
  couponCode: string | null;
  platformFeeAmount: number;
  teacherNetAmount: number;
  currency: CourseCurrency;
  provider: string;
  mode: PaymentGatewayMode;
  providerOrderId: string;
  providerPaymentId: string | null;
  paymentMethod: string | null;
  status: PaymentStatus;
  failureReason: string | null;
  refundedAt: Date | null;
  refundReason: string | null;
  refundedAmount: number;
  refunds: PaymentRefundRecord[];
  cancelledAt: Date | null;
  processedEventIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedPaymentDocument = HydratedDocument<PaymentDocument>;

const paymentSchema = new Schema<PaymentDocument>(
  {
    invoiceNumber: { type: String, required: true, unique: true, trim: true, maxlength: 48 },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    itemType: {
      type: String,
      enum: ["course_purchase", "subscription"],
      required: true,
    },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", default: null },
    planCode: {
      type: String,
      enum: ["pro_monthly", "pro_annual", null],
      default: null,
    },
    teacherId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    originalAmount: { type: Number, required: true, min: 0, default: 0 },
    grossAmount: { type: Number, required: true, min: 0 },
    amountSubunits: { type: Number, required: true, min: 0, default: 0 },
    discountAmount: { type: Number, required: true, min: 0, default: 0 },
    couponCode: { type: String, default: null, trim: true, uppercase: true, maxlength: 40 },
    platformFeeAmount: { type: Number, required: true, min: 0 },
    teacherNetAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ["INR", "USD"], required: true, default: "INR" },
    provider: { type: String, required: true, trim: true, maxlength: 40 },
    mode: { type: String, enum: ["sandbox", "test", "live"], required: true, default: "sandbox" },
    providerOrderId: { type: String, required: true, unique: true, sparse: true },
    providerPaymentId: { type: String, default: null, unique: true, sparse: true },
    paymentMethod: { type: String, default: null, trim: true, maxlength: 40 },
    status: {
      type: String,
      enum: [
        "created",
        "pending",
        "authorized",
        "captured",
        "paid",
        "failed",
        "cancelled",
        "refunded",
        "partially_refunded",
      ],
      required: true,
      default: "created",
    },
    failureReason: { type: String, default: null },
    refundedAt: { type: Date, default: null },
    refundReason: { type: String, default: null },
    refundedAmount: { type: Number, required: true, min: 0, default: 0 },
    refunds: {
      type: [
        {
          _id: false,
          refundId: { type: String, required: true },
          amount: { type: Number, required: true, min: 0 },
          reason: { type: String, required: true },
          status: { type: String, enum: ["pending", "processed", "failed"], default: "processed" },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    cancelledAt: { type: Date, default: null },
    processedEventIds: { type: [String], default: [] },
  },
  {
    collection: "payments",
    timestamps: true,
  },
);

paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.index({ teacherId: 1, status: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index({ processedEventIds: 1 });

export const PaymentModel: Model<PaymentDocument> =
  (mongoose.models.Payment as Model<PaymentDocument> | undefined) ??
  mongoose.model<PaymentDocument>("Payment", paymentSchema);
