import { z } from "zod";

export const createCheckoutOrderSchema = z
  .object({
    itemType: z.enum(["course", "subscription"]),
    courseId: z.string().trim().min(1).max(80).optional(),
    planCode: z.enum(["pro_monthly", "pro_annual"]).optional(),
    currency: z.enum(["INR", "USD"]).default("INR"),
    couponCode: z.string().trim().min(2).max(40).optional(),
  })
  .strict()
  .refine(
    (data) =>
      (data.itemType === "course" && Boolean(data.courseId)) ||
      (data.itemType === "subscription" && Boolean(data.planCode)),
    {
      message: "Specify courseId for course checkout or planCode for subscription checkout",
    },
  );

export const verifyPaymentCallbackSchema = z
  .object({
    orderId: z.string().trim().min(1, "Order ID is required").max(80),
    providerOrderId: z.string().trim().min(1, "Provider order ID is required").max(120),
    providerPaymentId: z.string().trim().min(1, "Provider payment ID is required").max(120),
    providerSignature: z.string().trim().min(1, "Payment signature is required").max(256),
    simulateFailure: z.boolean().optional().default(false),
    failureReason: z.string().trim().max(240).optional().default(""),
  })
  .strict();

export const cancelSubscriptionSchema = z
  .object({
    cancelAtPeriodEnd: z.boolean(),
  })
  .strict();

export const updateBillingSettingsSchema = z
  .object({
    proMonthlyInr: z.coerce.number().int().min(49).max(9999),
    proAnnualInr: z.coerce.number().int().min(499).max(99999),
    proMonthlyUsd: z.coerce.number().int().min(1).max(200),
    proAnnualUsd: z.coerce.number().int().min(10).max(2000),
    platformCommissionPercent: z.coerce.number().min(5).max(50),
  })
  .strict();

export const cancelPaymentSchema = z
  .object({
    reason: z.string().trim().max(240).optional().default("Checkout cancelled by student"),
  })
  .strict();

export const refundPaymentSchema = z
  .object({
    reason: z.string().trim().min(4, "Provide a refund reason").max(300),
    amount: z.coerce.number().positive("Refund amount must be positive").max(10_000_000).optional(),
  })
  .strict();

export const createTeacherPayoutSchema = z
  .object({
    teacherId: z.string().trim().min(1, "Teacher ID is required").max(80),
    amount: z.coerce.number().positive("Payout amount must be positive").max(10_000_000),
    currency: z.enum(["INR", "USD"]).default("INR"),
    payoutMethodSummary: z
      .string()
      .trim()
      .min(3)
      .max(120)
      .optional()
      .default("Bank / UPI Settlement"),
    payoutReference: z.string().trim().min(3, "Payout reference is required").max(120),
    notes: z.string().trim().max(400).optional().default(""),
  })
  .strict();

export const institutionalInquirySchema = z
  .object({
    organizationName: z.string().trim().min(2, "Organization name is required").max(140),
    contactName: z.string().trim().min(2).max(120).optional().default("Team Coordinator"),
    contactEmail: z.string().trim().email("Valid contact email is required"),
    seatCount: z.coerce.number().int().min(5, "Minimum 5 seats for institutional plans").max(50000),
    notes: z.string().trim().max(1000).optional().default(""),
  })
  .strict();

export type CreateCheckoutOrderInput = z.infer<typeof createCheckoutOrderSchema>;
export type VerifyPaymentCallbackInput = z.infer<typeof verifyPaymentCallbackSchema>;
export type CancelSubscriptionInput = z.infer<typeof cancelSubscriptionSchema>;
export type UpdateBillingSettingsInput = z.infer<typeof updateBillingSettingsSchema>;
export type CancelPaymentInput = z.infer<typeof cancelPaymentSchema>;
export type RefundPaymentInput = z.infer<typeof refundPaymentSchema>;
export type CreateTeacherPayoutInput = z.infer<typeof createTeacherPayoutSchema>;
export type InstitutionalInquiryInput = z.infer<typeof institutionalInquirySchema>;
