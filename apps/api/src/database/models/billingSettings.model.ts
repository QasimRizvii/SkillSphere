import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface BillingSettingsDocument {
  key: string;
  proMonthlyInr: number;
  proAnnualInr: number;
  proMonthlyUsd: number;
  proAnnualUsd: number;
  platformCommissionPercent: number;
  updatedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedBillingSettingsDocument = HydratedDocument<BillingSettingsDocument>;

const billingSettingsSchema = new Schema<BillingSettingsDocument>(
  {
    key: { type: String, required: true, unique: true, default: "singleton" },
    proMonthlyInr: { type: Number, required: true, min: 49, default: 149 },
    proAnnualInr: { type: Number, required: true, min: 499, default: 1188 },
    proMonthlyUsd: { type: Number, required: true, min: 1, default: 5 },
    proAnnualUsd: { type: Number, required: true, min: 10, default: 48 },
    platformCommissionPercent: { type: Number, required: true, min: 5, max: 50, default: 20 },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  {
    collection: "billingSettings",
    timestamps: true,
  },
);

export const BillingSettingsModel: Model<BillingSettingsDocument> =
  (mongoose.models.BillingSettings as Model<BillingSettingsDocument> | undefined) ??
  mongoose.model<BillingSettingsDocument>("BillingSettings", billingSettingsSchema);
