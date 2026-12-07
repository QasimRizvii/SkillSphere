import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { SandboxPaymentGatewayProvider } from "../integrations/payments/paymentGatewayProvider.js";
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
  harness: ReturnType<typeof setupHarness>,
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
    expect(verifyRes.body.data.payment.status).toBe("paid");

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
