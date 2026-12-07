import type { CouponDiscountType } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";

export interface CouponDocument {
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  currency: "INR" | "USD" | "ALL";
  applicableTo: "all" | "course" | "subscription";
  minOrderAmount: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: Date | null;
  createdByEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedCouponDocument = HydratedDocument<CouponDocument>;

const couponSchema = new Schema<CouponDocument>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 32,
    },
    description: { type: String, trim: true, maxlength: 200, default: "" },
    discountType: { type: String, enum: ["percent", "fixed"], required: true },
    discountValue: { type: Number, required: true, min: 1 },
    currency: { type: String, enum: ["INR", "USD", "ALL"], default: "ALL" },
    applicableTo: { type: String, enum: ["all", "course", "subscription"], default: "all" },
    minOrderAmount: { type: Number, min: 0, default: 0 },
    maxUses: { type: Number, min: 1, default: null },
    usedCount: { type: Number, min: 0, default: 0 },
    isActive: { type: Boolean, required: true, default: true },
    expiresAt: { type: Date, default: null },
    createdByEmail: { type: String, default: null },
  },
  {
    collection: "coupons",
    timestamps: true,
  },
);

couponSchema.index({ isActive: 1, expiresAt: 1 });

export const CouponModel: Model<CouponDocument> =
  (mongoose.models.Coupon as Model<CouponDocument> | undefined) ??
  mongoose.model<CouponDocument>("Coupon", couponSchema);
