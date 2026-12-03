import type { CourseCurrency, SubscriptionStatus } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface SubscriptionDocument {
  userId: Types.ObjectId;
  planCode: "pro_monthly" | "pro_annual";
  status: SubscriptionStatus;
  currency: CourseCurrency;
  amountPaid: number;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  latestPaymentId: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedSubscriptionDocument = HydratedDocument<SubscriptionDocument>;

const subscriptionSchema = new Schema<SubscriptionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    planCode: {
      type: String,
      enum: ["pro_monthly", "pro_annual"],
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "past_due", "cancelled", "expired"],
      required: true,
      default: "active",
    },
    currency: { type: String, enum: ["INR", "USD"], required: true, default: "INR" },
    amountPaid: { type: Number, required: true, min: 0 },
    currentPeriodStart: { type: Date, required: true },
    currentPeriodEnd: { type: Date, required: true },
    cancelAtPeriodEnd: { type: Boolean, required: true, default: false },
    latestPaymentId: { type: Schema.Types.ObjectId, ref: "Payment", default: null },
  },
  {
    collection: "subscriptions",
    timestamps: true,
  },
);

export const SubscriptionModel: Model<SubscriptionDocument> =
  (mongoose.models.Subscription as Model<SubscriptionDocument> | undefined) ??
  mongoose.model<SubscriptionDocument>("Subscription", subscriptionSchema);
