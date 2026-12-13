import crypto from "node:crypto";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import {
  ConfigurablePaymentGatewayProvider,
  SandboxPaymentGatewayProvider,
} from "../integrations/payments/paymentGatewayProvider.js";
import { resolveAndValidateRazorpayConfig } from "../integrations/payments/razorpayConfig.js";
import { DeterministicAiServiceClient } from "../modules/ai/ai.client.js";
import { InMemoryAiRepository } from "../modules/ai/ai.repository.js";
import type {
  AuthNotificationSender,
  AuthTokenDispatchPayload,
} from "../modules/auth/auth.mailer.js";
import { InMemoryAuthRepository } from "../modules/auth/auth.repository.js";
import { InMemoryBillingRepository } from "../modules/billing/billing.repository.js";
import { InMemoryCommunityRepository } from "../modules/community/community.repository.js";
import { InMemoryCourseRepository } from "../modules/courses/course.repository.js";
import { InMemoryLearningRepository } from "../modules/learning/learning.repository.js";
import { InMemoryTeacherRepository } from "../modules/teachers/teacher.repository.js";
import { InMemoryDocumentStorage } from "../utils/documentStorage.js";

class QuietNotifier implements AuthNotificationSender {
  public async sendEmailVerification(_p: AuthTokenDispatchPayload): Promise<void> {}
  public async sendPasswordReset(_p: AuthTokenDispatchPayload): Promise<void> {}
}

function setupHarness() {
  const authRepository = new InMemoryAuthRepository();
  const teacherRepository = new InMemoryTeacherRepository(authRepository);
  const courseRepository = new InMemoryCourseRepository(authRepository, teacherRepository);
  const learningRepository = new InMemoryLearningRepository(courseRepository);
  const aiRepository = new InMemoryAiRepository();
  const communityRepository = new InMemoryCommunityRepository(authRepository, courseRepository);
  const billingRepository = new InMemoryBillingRepository(authRepository, courseRepository);
  const paymentGateway = new SandboxPaymentGatewayProvider();

  const app = createApp({
    authRepository,
    teacherRepository,
    courseRepository,
    learningRepository,
    aiRepository,
    aiClient: new DeterministicAiServiceClient(),
    communityRepository,
    billingRepository,
    paymentGateway,
    documentStorage: new InMemoryDocumentStorage(),
    courseMediaStorage: new InMemoryDocumentStorage(),
    authNotifier: new QuietNotifier(),
  });

  return {
    app,
    authRepository,
    courseRepository,
    learningRepository,
    billingRepository,
    paymentGateway,
  };
}

async function createAccount(
  harness: { app: Parameters<typeof request>[0]; authRepository: InMemoryAuthRepository },
  opts: { fullName: string; email: string; isTeacher?: boolean; isAdmin?: boolean },
) {
  const password = "StrongPassword123!";
  const reg = await request(harness.app).post("/api/v1/auth/register").send({
    fullName: opts.fullName,
    email: opts.email,
    password,
  });
  expect(reg.status).toBe(201);
  const userId = reg.body.data.user.id as string;
  const user = harness.authRepository.users.get(userId)!;
  user.isEmailVerified = true;
  if (opts.isTeacher) {
    user.capabilities.teacher = true;
    user.teacherStatus = "approved";
  }
  if (opts.isAdmin) {
    user.adminRole = "super_admin";
  }

  const login = await request(harness.app).post("/api/v1/auth/login").send({
    email: opts.email,
    password,
  });
  return { userId, token: login.body.data.accessToken as string };
}

describe("M8 Monetization: Server Pricing, Checkout, Webhooks, Subscriptions, Refunds & Payouts", () => {
  it("supports course purchase checkout, Pro subscription upgrade, webhook signature/idempotency, refunds, payouts, and admin settings", async () => {
    const harness = setupHarness();
    const learner = await createAccount(harness, {
      fullName: "Amina Buyer",
      email: "amina-m8@example.com",
    });
    const learnerTwo = await createAccount(harness, {
      fullName: "Kabir Subscriber",
      email: "kabir-m8@example.com",
    });
    const teacher = await createAccount(harness, {
      fullName: "Prof. Vikram Sethi",
      email: "vikram-m8@example.com",
      isTeacher: true,
    });
    const admin = await createAccount(harness, {
      fullName: "Finance Admin",
      email: "admin-m8@example.com",
      isAdmin: true,
    });

    // 1. Public billing plans & institutional inquiry
    const plansRes = await request(harness.app).get("/api/v1/billing/plans");
    expect(plansRes.status).toBe(200);
    expect(plansRes.body.data.config.proMonthlyInr).toBe(149);
    expect(plansRes.body.data.config.proAnnualInr).toBe(1188);

    const inquiryRes = await request(harness.app)
      .post("/api/v1/billing/institutional-inquiries")
      .send({
        organizationName: "Deccan Engineering College",
        contactName: "Dean Patel",
        contactEmail: "dean@deccan.edu",
        seatCount: 120,
      });
    expect(inquiryRes.status).toBe(201);

    // 2. Publish a paid course (500 INR)
    const catRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: "Cloud Architecture", description: "Scalable production backends" });
    const categoryId = catRes.body.data.category.id as string;

    const courseRes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Production Payments & Ledgers",
        subtitle: "Idempotent webhooks and financial integrity",
        description: "End-to-end payments architecture using Express, TypeScript, and MongoDB.",
        categoryId,
        pricing: { isFree: false, amount: 500, currency: "INR" },
      });
    const courseId = courseRes.body.data.course.id as string;

    await request(harness.app)
      .put(`/api/v1/teacher/courses/${courseId}/curriculum`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        sections: [
          {
            title: "Module 1",
            order: 0,
            lessons: [
              {
                title: "Webhook Signatures",
                type: "article",
                durationMinutes: 15,
                isFreePreview: false,
                order: 0,
              },
            ],
          },
        ],
      });
    await request(harness.app)
      .post(`/api/v1/teacher/courses/${courseId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    await request(harness.app)
      .post(`/api/v1/admin/courses/${courseId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "publish" });

    // Reject client-tampered price fields
    const tampered = await request(harness.app)
      .post("/api/v1/payments/checkout")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ itemType: "course", courseId, currency: "INR", grossAmount: 1 });
    expect(tampered.status).toBe(400);

    // Create server-priced checkout order (500 INR -> 100 platform fee, 400 teacher net)
    const checkoutRes = await request(harness.app)
      .post("/api/v1/payments/checkout")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ itemType: "course", courseId, currency: "INR" });
    expect(checkoutRes.status).toBe(201);
    const order = checkoutRes.body.data.payment;
    expect(order.grossAmount).toBe(500);
    expect(order.platformFeeAmount).toBe(100);
    expect(order.teacherNetAmount).toBe(400);

    // Invalid signature rejected
    const badSigVerify = await request(harness.app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        orderId: order.id,
        providerOrderId: order.providerOrderId,
        providerPaymentId: checkoutRes.body.data.sandboxPaymentId,
        providerSignature: "tampered_bad_signature",
      });
    expect(badSigVerify.status).toBe(400);
    expect(badSigVerify.body.error.code).toBe("INVALID_PAYMENT_SIGNATURE");

    // Valid signature unlocks enrollment & invoice
    const verifyRes = await request(harness.app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        orderId: order.id,
        providerOrderId: order.providerOrderId,
        providerPaymentId: checkoutRes.body.data.sandboxPaymentId,
        providerSignature: checkoutRes.body.data.sandboxSignature,
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.payment.status).toBe("captured");

    const playerOk = await request(harness.app)
      .get(`/api/v1/learning/courses/${courseId}`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(playerOk.status).toBe(200);

    const invoiceRes = await request(harness.app)
      .get(`/api/v1/payments/me/${order.id}/invoice`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(invoiceRes.status).toBe(200);
    expect(invoiceRes.body.data.invoice.invoiceNumber).toBe(order.invoiceNumber);

    // 3. LearnerTwo buys second seat via Webhook & tests signature + idempotency
    const checkoutTwo = await request(harness.app)
      .post("/api/v1/payments/checkout")
      .set("Authorization", `Bearer ${learnerTwo.token}`)
      .send({ itemType: "course", courseId, currency: "INR" });
    const orderTwo = checkoutTwo.body.data.payment;

    const webhookPayload = JSON.stringify({
      eventId: "evt_sbx_course_2",
      eventType: "payment.captured",
      providerOrderId: orderTwo.providerOrderId,
      providerPaymentId: "pay_wh_002",
    });

    const badWebhook = await request(harness.app)
      .post("/api/v1/webhooks/payments")
      .set("Content-Type", "application/json")
      .set("x-payment-signature", "bad_hmac")
      .send(webhookPayload);
    expect(badWebhook.status).toBe(401);

    const validWhSig = harness.paymentGateway.signWebhookPayload(webhookPayload);
    const whOk = await request(harness.app)
      .post("/api/v1/webhooks/payments")
      .set("Content-Type", "application/json")
      .set("x-payment-signature", validWhSig)
      .send(webhookPayload);
    expect(whOk.status).toBe(200);
    expect(whOk.body.data.deduplicated).toBe(false);

    // Duplicate webhook eventId must deduplicate
    const whDup = await request(harness.app)
      .post("/api/v1/webhooks/payments")
      .set("Content-Type", "application/json")
      .set("x-payment-signature", validWhSig)
      .send(webhookPayload);
    expect(whDup.status).toBe(200);
    expect(whDup.body.data.deduplicated).toBe(true);

    // 4. Failed payment does not grant Pro access
    const subCheckoutFail = await request(harness.app)
      .post("/api/v1/payments/checkout")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ itemType: "subscription", planCode: "pro_monthly", currency: "INR" });
    const failVerify = await request(harness.app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        orderId: subCheckoutFail.body.data.payment.id,
        providerOrderId: subCheckoutFail.body.data.payment.providerOrderId,
        providerPaymentId: subCheckoutFail.body.data.sandboxPaymentId,
        providerSignature: subCheckoutFail.body.data.sandboxSignature,
        simulateFailure: true,
        failureReason: "Card declined",
      });
    expect(failVerify.status).toBe(200);
    expect(failVerify.body.data.payment.status).toBe("failed");

    const stillFree = await request(harness.app)
      .get("/api/v1/subscriptions/me")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(stillFree.body.data.tier).toBe("free");

    // 5. Successful Pro Annual checkout upgrades User.subscriptionTier to 'pro'
    const subCheckoutOk = await request(harness.app)
      .post("/api/v1/payments/checkout")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ itemType: "subscription", planCode: "pro_annual", currency: "INR" });
    expect(subCheckoutOk.body.data.payment.grossAmount).toBe(1188);

    const subVerifyOk = await request(harness.app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        orderId: subCheckoutOk.body.data.payment.id,
        providerOrderId: subCheckoutOk.body.data.payment.providerOrderId,
        providerPaymentId: subCheckoutOk.body.data.sandboxPaymentId,
        providerSignature: subCheckoutOk.body.data.sandboxSignature,
      });
    expect(subVerifyOk.status).toBe(200);
    expect(subVerifyOk.body.data.subscription.planCode).toBe("pro_annual");

    const nowPro = await request(harness.app)
      .get("/api/v1/subscriptions/me")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(nowPro.body.data.tier).toBe("pro");

    // Cancel at period end preference
    const cancelPref = await request(harness.app)
      .post("/api/v1/subscriptions/me/cancel")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ cancelAtPeriodEnd: true });
    expect(cancelPref.status).toBe(200);
    expect(cancelPref.body.data.subscription.cancelAtPeriodEnd).toBe(true);

    // 6. Refund revokes enrollment & downgrades refunded Pro tier & reverses teacher net earnings
    const refundCourse = await request(harness.app)
      .post(`/api/v1/admin/payments/${orderTwo.id}/refund`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ reason: "Learner requested 7-day refund" });
    expect(refundCourse.status).toBe(200);
    expect(refundCourse.body.data.payment.status).toBe("refunded");

    const playerRevoked = await request(harness.app)
      .get(`/api/v1/learning/courses/${courseId}`)
      .set("Authorization", `Bearer ${learnerTwo.token}`);
    expect(playerRevoked.status).toBe(403);
    expect(playerRevoked.body.error.code).toBe("ENROLLMENT_REVOKED");

    const refundSub = await request(harness.app)
      .post(`/api/v1/admin/payments/${subCheckoutOk.body.data.payment.id}/refund`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ reason: "Duplicate subscription refund" });
    expect(refundSub.status).toBe(200);

    const downgraded = await request(harness.app)
      .get("/api/v1/subscriptions/me")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(downgraded.body.data.tier).toBe("free");

    // 7. Teacher earnings & Admin payout balance guard (only 400 INR available since orderTwo was refunded)
    const earningsRes = await request(harness.app)
      .get("/api/v1/teacher/earnings")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(earningsRes.status).toBe(200);
    expect(earningsRes.body.data.earnings.availableBalance).toBe(400);

    const overPayout = await request(harness.app)
      .post("/api/v1/admin/payouts")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        teacherId: teacher.userId,
        amount: 600,
        currency: "INR",
        payoutReference: "UTR-OVER",
      });
    expect(overPayout.status).toBe(400);
    expect(overPayout.body.error.code).toBe("INSUFFICIENT_BALANCE");

    const validPayout = await request(harness.app)
      .post("/api/v1/admin/payouts")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        teacherId: teacher.userId,
        amount: 400,
        currency: "INR",
        payoutReference: "UTR-2026-0001",
      });
    expect(validPayout.status).toBe(201);

    const earningsAfterPayout = await request(harness.app)
      .get("/api/v1/teacher/earnings")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(earningsAfterPayout.body.data.earnings.availableBalance).toBe(0);

    // 8. Admin updates billing settings + audit log
    const settingsUpdate = await request(harness.app)
      .patch("/api/v1/admin/billing/settings")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        proMonthlyInr: 139,
        proAnnualInr: 1188,
        proMonthlyUsd: 5,
        proAnnualUsd: 48,
        platformCommissionPercent: 15,
      });
    expect(settingsUpdate.status).toBe(200);
    expect(settingsUpdate.body.data.config.proMonthlyInr).toBe(139);
    expect(harness.courseRepository.auditLogs.length).toBeGreaterThanOrEqual(1);
  });
});

function setupRazorpayHarness() {
  const authRepository = new InMemoryAuthRepository();
  const teacherRepository = new InMemoryTeacherRepository(authRepository);
  const courseRepository = new InMemoryCourseRepository(authRepository, teacherRepository);
  const learningRepository = new InMemoryLearningRepository(courseRepository);
  const aiRepository = new InMemoryAiRepository();
  const communityRepository = new InMemoryCommunityRepository(authRepository, courseRepository);
  const billingRepository = new InMemoryBillingRepository(authRepository, courseRepository);
  const keyId = "rzp_test_skillSphere123";
  const keySecret = "rzp_test_secret_value_for_unit_tests_32ch";
  const webhookSecret = "rzp_webhook_secret_for_unit_tests_32ch";
  const paymentGateway = new ConfigurablePaymentGatewayProvider({
    providerName: "razorpay",
    razorpayEnabled: true,
    mode: "test",
    keyId,
    keySecret,
    webhookSecret,
  });

  const app = createApp({
    authRepository,
    teacherRepository,
    courseRepository,
    learningRepository,
    aiRepository,
    aiClient: new DeterministicAiServiceClient(),
    communityRepository,
    billingRepository,
    paymentGateway,
    documentStorage: new InMemoryDocumentStorage(),
    courseMediaStorage: new InMemoryDocumentStorage(),
    authNotifier: new QuietNotifier(),
  });

  return {
    app,
    authRepository,
    courseRepository,
    learningRepository,
    billingRepository,
    paymentGateway,
    keyId,
    keySecret,
    webhookSecret,
  };
}

function signRazorpayCallback(orderId: string, paymentId: string, keySecret: string): string {
  return crypto.createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
}

describe("Razorpay Gateway Integration (Config, Orders, Verification, Webhooks, Retry & Refunds)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("validates Test vs Live env configuration without silent fallback or secret leakage", () => {
    const disabled = resolveAndValidateRazorpayConfig({ RAZORPAY_ENABLED: false });
    expect(disabled.enabled).toBe(false);
    expect(disabled.provider).toBe("sandbox");
    expect(disabled.mode).toBe("sandbox");

    const testCfg = resolveAndValidateRazorpayConfig({
      RAZORPAY_ENABLED: true,
      RAZORPAY_MODE: "test",
      RAZORPAY_KEY_ID: "rzp_test_abc123",
      RAZORPAY_KEY_SECRET: "test_secret_value_32_characters_long",
      RAZORPAY_WEBHOOK_SECRET: "webhook_secret_value_32_characters_long",
    });
    expect(testCfg.enabled).toBe(true);
    expect(testCfg.provider).toBe("razorpay");
    expect(testCfg.mode).toBe("test");

    const liveSecret = "live_secret_must_never_leak_in_errors_1234";
    expect(() =>
      resolveAndValidateRazorpayConfig({
        RAZORPAY_ENABLED: true,
        RAZORPAY_MODE: "test",
        RAZORPAY_KEY_ID: "rzp_live_abc123",
        RAZORPAY_KEY_SECRET: liveSecret,
        RAZORPAY_WEBHOOK_SECRET: "webhook_secret_value_32_characters_long",
      }),
    ).toThrow(/RAZORPAY_MODE=test cannot use a live key/);

    let caughtMessage = "";
    try {
      resolveAndValidateRazorpayConfig({
        RAZORPAY_ENABLED: true,
        RAZORPAY_MODE: "live",
        RAZORPAY_KEY_ID: "rzp_test_wrong_key",
        RAZORPAY_KEY_SECRET: liveSecret,
        RAZORPAY_WEBHOOK_SECRET: "webhook_secret_value_32_characters_long",
      });
    } catch (err) {
      caughtMessage = err instanceof Error ? err.message : "";
    }
    expect(caughtMessage).toMatch(/RAZORPAY_MODE=live cannot use a test key/);
    expect(caughtMessage).not.toContain(liveSecret);

    expect(() =>
      resolveAndValidateRazorpayConfig({
        NODE_ENV: "production",
        API_URL: "http://localhost:4000",
        RAZORPAY_ENABLED: true,
        RAZORPAY_MODE: "live",
        RAZORPAY_KEY_ID: "rzp_live_prod_123",
        RAZORPAY_KEY_SECRET: liveSecret,
        RAZORPAY_WEBHOOK_SECRET: "webhook_secret_value_32_characters_long",
      }),
    ).toThrow(/localhost/);
  });

  it("handles public gateway config, free course direct enrollment, server-side Razorpay orders, callbacks, retries, webhooks & partial/full refunds", async () => {
    const harness = setupRazorpayHarness();

    const learner = await createAccount(harness, {
      fullName: "Riya Student",
      email: "riya-rzp@example.com",
    });
    const learnerTwo = await createAccount(harness, {
      fullName: "Arjun Student",
      email: "arjun-rzp@example.com",
    });
    const teacher = await createAccount(harness, {
      fullName: "Dr. Meera Nair",
      email: "meera-rzp@example.com",
      isTeacher: true,
    });
    const admin = await createAccount(harness, {
      fullName: "Finance Admin",
      email: "finance-rzp@example.com",
      isAdmin: true,
    });

    // 1. Public gateway config never exposes secrets
    const cfgRes = await request(harness.app).get("/api/v1/billing/config");
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.data.gateway.enabled).toBe(true);
    expect(cfgRes.body.data.gateway.mode).toBe("test");
    expect(cfgRes.body.data.gateway.keyId).toBe(harness.keyId);
    expect(JSON.stringify(cfgRes.body)).not.toContain(harness.keySecret);
    expect(JSON.stringify(cfgRes.body)).not.toContain(harness.webhookSecret);

    // 2. Create category, paid course (1000 INR) + free course (0 INR) + coupon (SAVE20 => 20% off => 800 INR = 80000 paise)
    const catRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: "Payment Systems", description: "Gateway & ledger architecture" });
    expect(catRes.status).toBe(201);
    const categoryId = catRes.body.data.category.id as string;

    const paidCourseRes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Razorpay Production Mastery",
        subtitle: "End-to-end payment engineering",
        description: "Orders, HMAC signatures, idempotent webhooks, and partial refunds.",
        categoryId,
        pricing: { isFree: false, amount: 1000, currency: "INR" },
      });
    expect(paidCourseRes.status).toBe(201);
    const paidCourseId = paidCourseRes.body.data.course.id as string;

    await request(harness.app)
      .put(`/api/v1/teacher/courses/${paidCourseId}/curriculum`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        sections: [
          {
            title: "Core Module",
            order: 0,
            lessons: [
              {
                title: "Razorpay Orders & Webhooks",
                type: "article",
                durationMinutes: 12,
                isFreePreview: false,
                order: 0,
              },
            ],
          },
        ],
      });
    await request(harness.app)
      .post(`/api/v1/teacher/courses/${paidCourseId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    const pubPaid = await request(harness.app)
      .post(`/api/v1/admin/courses/${paidCourseId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "publish" });
    expect(pubPaid.status).toBe(200);

    const freeCourseRes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Open Community Starter",
        subtitle: "Free course direct enrollment",
        description: "Complete free community introduction to modern online learning.",
        categoryId,
        pricing: { isFree: true, amount: 0, currency: "INR" },
      });
    expect(freeCourseRes.status).toBe(201);
    const freeCourseId = freeCourseRes.body.data.course.id as string;
    await request(harness.app)
      .put(`/api/v1/teacher/courses/${freeCourseId}/curriculum`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        sections: [
          {
            title: "Welcome",
            order: 0,
            lessons: [
              {
                title: "Intro",
                type: "article",
                durationMinutes: 5,
                isFreePreview: true,
                order: 0,
              },
            ],
          },
        ],
      });
    await request(harness.app)
      .post(`/api/v1/teacher/courses/${freeCourseId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    await request(harness.app)
      .post(`/api/v1/admin/courses/${freeCourseId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "publish" });

    // Free course checkout rejected + direct enrollment works without payment
    const freeCheckoutErr = await request(harness.app)
      .post("/api/v1/payments/checkout")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ itemType: "course", courseId: freeCourseId, currency: "INR" });
    expect(freeCheckoutErr.status).toBe(400);
    expect(freeCheckoutErr.body.error.code).toBe("COURSE_IS_FREE");

    const freeEnroll = await request(harness.app)
      .post(`/api/v1/courses/${freeCourseId}/enroll`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({});
    expect(freeEnroll.status).toBe(201);

    await request(harness.app)
      .post("/api/v1/admin/coupons")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        code: "SAVE20",
        description: "20% launch coupon",
        discountType: "percent",
        discountValue: 20,
        currency: "INR",
        applicableTo: "course",
        minOrderAmount: 100,
      });

    let orderSeq = 0;
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://api.razorpay.com/v1/orders" && init?.method === "POST") {
        orderSeq += 1;
        const body = JSON.parse(String(init.body ?? "{}")) as {
          amount: number;
          currency: string;
        };
        return new Response(
          JSON.stringify({
            id: `order_RzpTest00${orderSeq}`,
            amount: body.amount,
            currency: body.currency,
            status: "created",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url === "https://api.razorpay.com/v1/payments/pay_rzp_pending_1") {
        return new Response(
          JSON.stringify({
            id: "pay_rzp_pending_1",
            order_id: "order_RzpTest001",
            status: "authorized",
            amount: 80000,
            currency: "INR",
            method: "upi",
            captured: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url === "https://api.razorpay.com/v1/payments/pay_rzp_wrong_amt") {
        return new Response(
          JSON.stringify({
            id: "pay_rzp_wrong_amt",
            order_id: "order_RzpTest001",
            status: "captured",
            amount: 100,
            currency: "INR",
            method: "upi",
            captured: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url === "https://api.razorpay.com/v1/payments/pay_rzp_ok_1") {
        return new Response(
          JSON.stringify({
            id: "pay_rzp_ok_1",
            order_id: "order_RzpTest002",
            status: "captured",
            amount: 80000,
            currency: "INR",
            method: "upi",
            captured: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (
        url === "https://api.razorpay.com/v1/payments/pay_rzp_ok_1/refund" &&
        init?.method === "POST"
      ) {
        const body = JSON.parse(String(init.body ?? "{}")) as { amount: number };
        return new Response(
          JSON.stringify({
            id: `rfnd_Rzp_${body.amount}`,
            amount: body.amount,
            status: "processed",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      return new Response(JSON.stringify({ error: { description: "Unexpected URL" } }), {
        status: 404,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    // 3. Server-side Razorpay order creation computes 1000 - 20% = 800 INR (80000 paise)
    const orderRes = await request(harness.app)
      .post("/api/v1/payments/checkout")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        itemType: "course",
        courseId: paidCourseId,
        currency: "USD", // ignored because course pricing currency is INR
        couponCode: "SAVE20",
      });
    expect(orderRes.status).toBe(201);
    const paymentOne = orderRes.body.data.payment;
    expect(paymentOne.grossAmount).toBe(800);
    expect(paymentOne.discountAmount).toBe(200);
    expect(paymentOne.amountSubunits).toBe(80000);
    expect(paymentOne.currency).toBe("INR");
    expect(orderRes.body.data.razorpay).toMatchObject({
      keyId: harness.keyId,
      orderId: "order_RzpTest001",
      amountSubunits: 80000,
      currency: "INR",
      mode: "test",
    });

    // Duplicate open checkout reuses open order instead of calling Razorpay Orders API again
    const dupOrderRes = await request(harness.app)
      .post("/api/v1/payments/checkout")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ itemType: "course", courseId: paidCourseId, currency: "INR", couponCode: "SAVE20" });
    expect(dupOrderRes.body.data.payment.id).toBe(paymentOne.id);

    // Invalid signature rejected
    const badSig = await request(harness.app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        orderId: paymentOne.id,
        providerOrderId: "order_RzpTest001",
        providerPaymentId: "pay_rzp_ok_1",
        providerSignature: "deadbeef",
      });
    expect(badSig.status).toBe(400);
    expect(badSig.body.error.code).toBe("INVALID_PAYMENT_SIGNATURE");

    // Invalid order ID rejected
    const badOrder = await request(harness.app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        orderId: paymentOne.id,
        providerOrderId: "order_wrong",
        providerPaymentId: "pay_rzp_ok_1",
        providerSignature: signRazorpayCallback("order_wrong", "pay_rzp_ok_1", harness.keySecret),
      });
    expect(badOrder.status).toBe(400);
    expect(badOrder.body.error.code).toBe("INVALID_PAYMENT_ORDER");

    // Incorrect remote amount rejected without granting enrollment
    const wrongAmt = await request(harness.app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        orderId: paymentOne.id,
        providerOrderId: "order_RzpTest001",
        providerPaymentId: "pay_rzp_wrong_amt",
        providerSignature: signRazorpayCallback(
          "order_RzpTest001",
          "pay_rzp_wrong_amt",
          harness.keySecret,
        ),
      });
    expect(wrongAmt.status).toBe(400);
    expect(wrongAmt.body.error.code).toBe("PAYMENT_AMOUNT_MISMATCH");

    // Pending / authorized payment does NOT unlock course access
    const pendingRes = await request(harness.app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        orderId: paymentOne.id,
        providerOrderId: "order_RzpTest001",
        providerPaymentId: "pay_rzp_pending_1",
        providerSignature: signRazorpayCallback(
          "order_RzpTest001",
          "pay_rzp_pending_1",
          harness.keySecret,
        ),
      });
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.data.payment.status).toBe("authorized");
    const lockedBeforeCapture = await request(harness.app)
      .get(`/api/v1/learning/courses/${paidCourseId}`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(lockedBeforeCapture.status).toBe(403);

    // Cancelled checkout & Retry payment flow
    const cancelRes = await request(harness.app)
      .post(`/api/v1/payments/${paymentOne.id}/cancel`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ reason: "User dismissed checkout modal" });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.payment.status).toBe("cancelled");

    const retryRes = await request(harness.app)
      .post(`/api/v1/payments/${paymentOne.id}/retry`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(retryRes.status).toBe(201);
    const paymentRetried = retryRes.body.data.payment;
    expect(paymentRetried.providerOrderId).toBe("order_RzpTest002");

    // Successful verification captures payment, unlocks enrollment & notifies student + teacher
    const validSig = signRazorpayCallback("order_RzpTest002", "pay_rzp_ok_1", harness.keySecret);
    const verifyOk = await request(harness.app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        orderId: paymentRetried.id,
        providerOrderId: "order_RzpTest002",
        providerPaymentId: "pay_rzp_ok_1",
        providerSignature: validSig,
      });
    expect(verifyOk.status).toBe(200);
    expect(verifyOk.body.data.payment.status).toBe("captured");
    expect(verifyOk.body.data.payment.paymentMethod).toBe("upi");

    // Duplicate callback callback stays idempotent
    const dupCallback = await request(harness.app)
      .post("/api/v1/payments/verify")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        orderId: paymentRetried.id,
        providerOrderId: "order_RzpTest002",
        providerPaymentId: "pay_rzp_ok_1",
        providerSignature: validSig,
      });
    expect(dupCallback.status).toBe(200);
    expect(dupCallback.body.data.payment.status).toBe("captured");

    // Course unlocked & payment history + admin finance visibility
    const unlocked = await request(harness.app)
      .get(`/api/v1/learning/courses/${paidCourseId}`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(unlocked.status).toBe(200);

    const adminPayments = await request(harness.app)
      .get("/api/v1/admin/payments")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminPayments.status).toBe(200);
    expect(
      adminPayments.body.data.payments.some(
        (p: { providerOrderId: string; status: string }) =>
          p.providerOrderId === "order_RzpTest002" && p.status === "captured",
      ),
    ).toBe(true);

    // Cannot cancel an already captured payment
    const cancelCapturedErr = await request(harness.app)
      .post(`/api/v1/payments/${paymentRetried.id}/cancel`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({});
    expect(cancelCapturedErr.status).toBe(400);
    expect(cancelCapturedErr.body.error.code).toBe("CANNOT_CANCEL_SETTLED_PAYMENT");

    // 4. LearnerTwo uses order.paid Razorpay webhook (works even if browser closed) & payment.failed
    const orderTwoRes = await request(harness.app)
      .post("/api/v1/payments/checkout")
      .set("Authorization", `Bearer ${learnerTwo.token}`)
      .send({ itemType: "course", courseId: paidCourseId, currency: "INR" });
    expect(orderTwoRes.status).toBe(201);
    expect(orderTwoRes.body.data.payment.providerOrderId).toBe("order_RzpTest003");

    const razorpayOrderPaidBody = JSON.stringify({
      entity: "event",
      event: "order.paid",
      payload: {
        payment: {
          entity: {
            id: "pay_rzp_wh_003",
            order_id: "order_RzpTest003",
            amount: 100000,
            currency: "INR",
            method: "card",
            status: "captured",
          },
        },
        order: {
          entity: {
            id: "order_RzpTest003",
            amount: 100000,
            amount_paid: 100000,
            currency: "INR",
          },
        },
      },
    });
    const rzpWhSig = harness.paymentGateway.signWebhookPayload(razorpayOrderPaidBody);
    const whRes = await request(harness.app)
      .post("/api/v1/webhooks/razorpay")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", rzpWhSig)
      .set("x-razorpay-event-id", "evt_rzp_order_paid_3")
      .send(razorpayOrderPaidBody);
    expect(whRes.status).toBe(200);
    expect(whRes.body.data.deduplicated).toBe(false);

    const whDup = await request(harness.app)
      .post("/api/v1/webhooks/razorpay")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", rzpWhSig)
      .set("x-razorpay-event-id", "evt_rzp_order_paid_3")
      .send(razorpayOrderPaidBody);
    expect(whDup.status).toBe(200);
    expect(whDup.body.data.deduplicated).toBe(true);

    const unlockedViaWebhook = await request(harness.app)
      .get(`/api/v1/learning/courses/${paidCourseId}`)
      .set("Authorization", `Bearer ${learnerTwo.token}`);
    expect(unlockedViaWebhook.status).toBe(200);

    // 5. Partial refund followed by remaining refund
    const partialRefund = await request(harness.app)
      .post(`/api/v1/admin/payments/${paymentRetried.id}/refund`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ reason: "Goodwill partial fee adjustment", amount: 300 });
    expect(partialRefund.status).toBe(200);
    expect(partialRefund.body.data.payment.status).toBe("partially_refunded");
    expect(partialRefund.body.data.payment.refundedAmount).toBe(300);

    const overRefund = await request(harness.app)
      .post(`/api/v1/admin/payments/${paymentRetried.id}/refund`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ reason: "Attempt over-refund", amount: 600 });
    expect(overRefund.status).toBe(400);
    expect(overRefund.body.error.code).toBe("INVALID_REFUND_AMOUNT");

    const finalRefund = await request(harness.app)
      .post(`/api/v1/admin/payments/${paymentRetried.id}/refund`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ reason: "Complete full refund" });
    expect(finalRefund.status).toBe(200);
    expect(finalRefund.body.data.payment.status).toBe("refunded");
    expect(finalRefund.body.data.payment.refundedAmount).toBe(800);

    const revokedAfterFullRefund = await request(harness.app)
      .get(`/api/v1/learning/courses/${paidCourseId}`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(revokedAfterFullRefund.status).toBe(403);
    expect(revokedAfterFullRefund.body.error.code).toBe("ENROLLMENT_REVOKED");
  });
});
