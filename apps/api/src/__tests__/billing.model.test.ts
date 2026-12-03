import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import {
  BillingSettingsModel,
  InstitutionalInquiryModel,
  PaymentModel,
  PayoutModel,
  SubscriptionModel,
} from "../database/models/index.js";

describe("M8 Mongoose BillingSettings, Payment, Subscription, Payout & Inquiry Schemas", () => {
  it("enforces defaults, constraints, and indexes across M8 models", () => {
    const userId = new mongoose.Types.ObjectId();
    const teacherId = new mongoose.Types.ObjectId();
    const courseId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();

    const settings = new BillingSettingsModel({});
    expect(settings.validateSync()).toBeUndefined();
    expect(settings.proMonthlyInr).toBe(149);
    expect(settings.proAnnualInr).toBe(1188);
    expect(settings.platformCommissionPercent).toBe(20);

    const payment = new PaymentModel({
      invoiceNumber: "INV-2026-AABBCCDD",
      userId,
      itemType: "course_purchase",
      courseId,
      teacherId,
      grossAmount: 499,
      platformFeeAmount: 99.8,
      teacherNetAmount: 399.2,
      currency: "INR",
      provider: "sandbox",
      providerOrderId: "order_sbx_123456",
    });
    expect(payment.validateSync()).toBeUndefined();
    expect(payment.status).toBe("created");
    expect(
      PaymentModel.schema
        .indexes()
        .some(([f]) => f.teacherId === 1 && f.status === 1 && f.createdAt === -1),
    ).toBe(true);

    const subscription = new SubscriptionModel({
      userId,
      planCode: "pro_annual",
      currency: "INR",
      amountPaid: 1188,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 365 * 86400_000),
    });
    expect(subscription.validateSync()).toBeUndefined();
    expect(subscription.cancelAtPeriodEnd).toBe(false);

    const payout = new PayoutModel({
      teacherId,
      amount: 399.2,
      currency: "INR",
      payoutMethodSummary: "UPI",
      payoutReference: "UTR-001",
      processedBy: adminId,
    });
    expect(payout.validateSync()).toBeUndefined();

    const inquiry = new InstitutionalInquiryModel({
      organizationName: "State Tech University",
      contactName: "Dr. Nair",
      contactEmail: "nair@statetech.edu",
      seatCount: 150,
    });
    expect(inquiry.validateSync()).toBeUndefined();
    expect(inquiry.status).toBe("new");
  });
});
