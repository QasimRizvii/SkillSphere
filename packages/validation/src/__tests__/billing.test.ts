import { describe, expect, it } from "vitest";
import {
  createCheckoutOrderSchema,
  createTeacherPayoutSchema,
  institutionalInquirySchema,
  updateBillingSettingsSchema,
} from "../billing.js";

describe("M8 billing & payment validation schemas", () => {
  it("validates checkout, billing settings, payouts, inquiries and blocks client-tampered prices", () => {
    const validCheckout = createCheckoutOrderSchema.safeParse({
      itemType: "subscription",
      planCode: "pro_annual",
      currency: "INR",
    });
    expect(validCheckout.success).toBe(true);

    const tamperedCheckout = createCheckoutOrderSchema.safeParse({
      itemType: "course",
      courseId: "course-1",
      currency: "INR",
      grossAmount: 1,
    });
    expect(tamperedCheckout.success).toBe(false);

    const validSettings = updateBillingSettingsSchema.safeParse({
      proMonthlyInr: 149,
      proAnnualInr: 1188,
      proMonthlyUsd: 5,
      proAnnualUsd: 48,
      platformCommissionPercent: 20,
    });
    expect(validSettings.success).toBe(true);

    const validPayout = createTeacherPayoutSchema.safeParse({
      teacherId: "teacher-1",
      amount: 399.2,
      currency: "INR",
      payoutReference: "UTR-2026-0001",
    });
    expect(validPayout.success).toBe(true);

    const validInquiry = institutionalInquirySchema.safeParse({
      organizationName: "Deccan Engineering College",
      contactEmail: "dean@deccan.edu",
      seatCount: 250,
    });
    expect(validInquiry.success).toBe(true);
  });
});
