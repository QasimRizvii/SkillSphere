import {
  cancelPaymentSchema,
  cancelSubscriptionSchema,
  createCheckoutOrderSchema,
  createTeacherPayoutSchema,
  institutionalInquirySchema,
  refundPaymentSchema,
  updateBillingSettingsSchema,
  verifyPaymentCallbackSchema,
} from "@skillsphere/validation";
import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import { requireCapability, requirePermission } from "../../middleware/auth.middleware.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import type { BillingController } from "./billing.controller.js";

export function createBillingRouter(options: { controller: BillingController }): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get("/config", options.controller.getGatewayConfig);
  router.get("/plans", options.controller.getPlans);
  router.post(
    "/institutional-inquiries",
    validateRequest({ body: institutionalInquirySchema }),
    options.controller.submitInstitutionalInquiry,
  );
  return router;
}

export function createPaymentsRouter(options: {
  controller: BillingController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.post(
    "/checkout",
    options.requireAuth,
    validateRequest({ body: createCheckoutOrderSchema }),
    options.controller.createCheckoutOrder,
  );
  router.post(
    "/verify",
    options.requireAuth,
    validateRequest({ body: verifyPaymentCallbackSchema }),
    options.controller.verifyPaymentCallback,
  );
  router.post(
    "/:paymentId/cancel",
    options.requireAuth,
    validateRequest({ body: cancelPaymentSchema }),
    options.controller.cancelPayment,
  );
  router.post("/:paymentId/retry", options.requireAuth, options.controller.retryPayment);
  router.get("/me", options.requireAuth, options.controller.listMyPayments);
  router.get("/me/:paymentId/invoice", options.requireAuth, options.controller.getPaymentInvoice);
  return router;
}

export function createSubscriptionsRouter(options: {
  controller: BillingController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get("/me", options.requireAuth, options.controller.getMySubscription);
  router.post(
    "/me/cancel",
    options.requireAuth,
    validateRequest({ body: cancelSubscriptionSchema }),
    options.controller.cancelMySubscription,
  );
  return router;
}

export function createWebhooksRouter(options: { controller: BillingController }): ExpressRouter {
  const router: ExpressRouter = Router();
  router.post("/payments", options.controller.handlePaymentWebhook);
  router.post("/razorpay", options.controller.handlePaymentWebhook);
  return router;
}

export function createTeacherEarningsRouter(options: {
  controller: BillingController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get(
    "/",
    options.requireAuth,
    requireCapability("teacher"),
    options.controller.getTeacherEarnings,
  );
  return router;
}

export function createAdminBillingRouter(options: {
  controller: BillingController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.patch(
    "/settings",
    options.requireAuth,
    requirePermission("finance:manage"),
    validateRequest({ body: updateBillingSettingsSchema }),
    options.controller.adminUpdateSettings,
  );
  return router;
}

export function createAdminPaymentsRouter(options: {
  controller: BillingController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardFinance = requirePermission("finance:manage");
  router.get("/", options.requireAuth, guardFinance, options.controller.adminListPayments);
  router.post(
    "/:paymentId/refund",
    options.requireAuth,
    guardFinance,
    validateRequest({ body: refundPaymentSchema }),
    options.controller.adminRefundPayment,
  );
  return router;
}

export function createAdminPayoutsRouter(options: {
  controller: BillingController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardFinance = requirePermission("finance:manage");
  router.get("/", options.requireAuth, guardFinance, options.controller.adminListPayouts);
  router.post(
    "/",
    options.requireAuth,
    guardFinance,
    validateRequest({ body: createTeacherPayoutSchema }),
    options.controller.adminCreatePayout,
  );
  return router;
}
