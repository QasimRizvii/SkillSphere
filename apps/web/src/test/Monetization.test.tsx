import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type {
  BillingPlanConfigDto,
  CheckoutOrderPayloadDto,
  CourseDetailDto,
  InvoiceDto,
  PaymentRecordDto,
  PublicUserDto,
  SubscriptionDto,
  TeacherEarningsSummaryDto,
} from "@skillsphere/shared-types";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
import * as adminService from "@/services/adminService";
import * as billingService from "@/services/billingService";
import * as courseService from "@/services/courseService";
import * as learningService from "@/services/learningService";
import * as teacherService from "@/services/teacherService";
import { useAuthStore } from "@/store/authStore";

function makeUser(overrides: Partial<PublicUserDto> = {}): PublicUserDto {
  return {
    id: "user-1",
    fullName: "Amina Learner",
    email: "amina@example.com",
    capabilities: { learner: true, teacher: false },
    teacherStatus: "none",
    adminRole: "none",
    subscriptionTier: "free",
    isEmailVerified: true,
    status: "active",
    headline: "Builder",
    bio: "",
    timezone: "UTC",
    preferredLanguage: "en",
    avatarUrl: null,
    lastLoginAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const SAMPLE_CONFIG: BillingPlanConfigDto = {
  proMonthlyInr: 149,
  proAnnualInr: 1188,
  proMonthlyUsd: 5,
  proAnnualUsd: 48,
  platformCommissionPercent: 20,
  updatedAt: new Date().toISOString(),
  plans: [],
};

const PAID_COURSE: CourseDetailDto = {
  id: "course-paid-1",
  teacherId: "teacher-1",
  teacherProfileId: "tp-1",
  instructor: {
    userId: "teacher-1",
    displayName: "Prof. Vikram Sethi",
    headline: "Staff Architect",
    expertiseAreas: ["Payments"],
    isVerifiedEducator: true,
  },
  title: "Production Payments & Ledgers",
  slug: "production-payments",
  subtitle: "Build idempotent payment engines.",
  description: "Full architecture for orders, webhooks, refunds, and double-entry ledgers.",
  categoryId: "cat-1",
  categoryName: "Architecture",
  categorySlug: "architecture",
  level: "advanced",
  language: "English",
  thumbnailUrl: null,
  promoVideoMeta: null,
  pricing: { isFree: false, amount: 500, currency: "INR" },
  learningOutcomes: ["Design webhook idempotency"],
  prerequisites: [],
  tags: ["payments"],
  sections: [
    {
      sectionId: "sec-1",
      title: "Module 1",
      description: "",
      order: 0,
      lessons: [
        {
          lessonId: "les-1",
          title: "HMAC Signatures",
          description: "Verify webhook signatures.",
          type: "article",
          durationMinutes: 12,
          isFreePreview: false,
          mediaAssetKey: null,
          order: 0,
        },
      ],
    },
  ],
  totalDurationMinutes: 12,
  totalLessons: 1,
  status: "published",
  ratingAverage: 5,
  ratingCount: 1,
  enrollmentCount: 10,
  publishedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  reviewSummary: { ratingAverage: 5, ratingCount: 1, recentReviews: [] },
};

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SkillSphere M8 Monetization: Pricing Checkout, Course Purchase, Billing/Invoices, Teacher Earnings & Admin Billing UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: "mock-token",
      user: makeUser(),
      isInitialized: true,
    });
  });

  it("completes Pro upgrade checkout from /pricing and renders /billing subscription + invoice modal", async () => {
    const user = userEvent.setup();

    const subPayment: PaymentRecordDto = {
      id: "pay-sub-1",
      invoiceNumber: "INV-2026-SUB00001",
      userId: "user-1",
      itemType: "subscription",
      courseId: null,
      planCode: "pro_annual",
      teacherId: null,
      grossAmount: 1188,
      platformFeeAmount: 1188,
      teacherNetAmount: 0,
      currency: "INR",
      provider: "sandbox",
      providerOrderId: "order_sbx_sub1",
      providerPaymentId: "pay_sbx_sub1",
      status: "paid",
      failureReason: null,
      refundedAt: null,
      refundReason: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const subDto: SubscriptionDto = {
      id: "sub-1",
      userId: "user-1",
      planCode: "pro_annual",
      status: "active",
      currency: "INR",
      amountPaid: 1188,
      currentPeriodStart: new Date().toISOString(),
      currentPeriodEnd: new Date(Date.now() + 365 * 86400_000).toISOString(),
      cancelAtPeriodEnd: false,
      latestPaymentId: "pay-sub-1",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    vi.spyOn(billingService, "getBillingPlans").mockResolvedValue(SAMPLE_CONFIG);
    vi.spyOn(billingService, "createCheckoutOrder").mockResolvedValue({
      payment: { ...subPayment, status: "created", providerPaymentId: null },
      provider: "sandbox",
      sandboxPaymentId: "pay_sbx_sub1",
      sandboxSignature: "sig_sub1",
    } satisfies CheckoutOrderPayloadDto);
    vi.spyOn(billingService, "verifyPaymentCallback").mockResolvedValue({
      payment: subPayment,
      subscription: subDto,
      enrolledCourseSlug: null,
    });
    vi.spyOn(billingService, "getMySubscription").mockResolvedValue({
      subscription: subDto,
      tier: "pro",
    });
    vi.spyOn(billingService, "listMyPayments").mockResolvedValue([subPayment]);
    vi.spyOn(billingService, "getPaymentInvoice").mockResolvedValue({
      invoiceNumber: "INV-2026-SUB00001",
      issuedAt: new Date().toISOString(),
      buyerName: "Amina Learner",
      buyerEmail: "amina@example.com",
      itemDescription: "SkillSphere Learner Pro Annual Subscription",
      itemType: "subscription",
      currency: "INR",
      grossAmount: 1188,
      platformFeeAmount: 1188,
      teacherNetAmount: 0,
      status: "paid",
      provider: "sandbox",
      providerOrderId: "order_sbx_sub1",
      providerPaymentId: "pay_sbx_sub1",
    } satisfies InvoiceDto);
    const cancelSpy = vi
      .spyOn(billingService, "setSubscriptionCancelAtPeriodEnd")
      .mockResolvedValue({ ...subDto, cancelAtPeriodEnd: true });

    renderAt("/pricing");

    await user.click(await screen.findByRole("button", { name: /Upgrade to Pro/i }));
    expect(await screen.findByText(/INV-2026-SUB00001/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Approve Sandbox Payment/i }));

    expect(await screen.findByText(/Subscriptions & Invoices/i)).toBeInTheDocument();
    expect(await screen.findByText(/INV-2026-SUB00001/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /View Invoice/i }));
    expect(
      await screen.findByText(/SkillSphere Learner Pro Annual Subscription/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Close$/i }));

    await user.click(screen.getByRole("button", { name: /Cancel at Period End/i }));
    expect(cancelSpy).toHaveBeenCalledWith(true);
  });

  it("completes paid course checkout on CourseDetailPage and opens CoursePlayerPage", async () => {
    const user = userEvent.setup();

    vi.spyOn(courseService, "getPublicCourseDetail").mockResolvedValue(PAID_COURSE);
    vi.spyOn(learningService, "listMyEnrollments").mockResolvedValue([]);
    vi.spyOn(billingService, "createCheckoutOrder").mockResolvedValue({
      payment: {
        id: "pay-crs-1",
        invoiceNumber: "INV-2026-CRS00001",
        userId: "user-1",
        itemType: "course_purchase",
        courseId: "course-paid-1",
        planCode: null,
        teacherId: "teacher-1",
        grossAmount: 500,
        platformFeeAmount: 100,
        teacherNetAmount: 400,
        currency: "INR",
        provider: "sandbox",
        providerOrderId: "order_sbx_crs1",
        providerPaymentId: null,
        status: "created",
        failureReason: null,
        refundedAt: null,
        refundReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      provider: "sandbox",
      sandboxPaymentId: "pay_sbx_crs1",
      sandboxSignature: "sig_crs1",
    });
    vi.spyOn(billingService, "verifyPaymentCallback").mockResolvedValue({
      payment: {
        id: "pay-crs-1",
        invoiceNumber: "INV-2026-CRS00001",
        userId: "user-1",
        itemType: "course_purchase",
        courseId: "course-paid-1",
        planCode: null,
        teacherId: "teacher-1",
        grossAmount: 500,
        platformFeeAmount: 100,
        teacherNetAmount: 400,
        currency: "INR",
        provider: "sandbox",
        providerOrderId: "order_sbx_crs1",
        providerPaymentId: "pay_sbx_crs1",
        status: "paid",
        failureReason: null,
        refundedAt: null,
        refundReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      enrolledCourseSlug: "production-payments",
    });
    vi.spyOn(learningService, "getCoursePlayer").mockResolvedValue({
      course: PAID_COURSE,
      enrollment: {
        id: "enr-1",
        userId: "user-1",
        courseId: "course-paid-1",
        status: "active",
        enrolledAt: new Date().toISOString(),
        lastAccessedAt: new Date().toISOString(),
        lastLessonId: "les-1",
        progressPercent: 0,
        completedLessonsCount: 0,
        totalLessonsSnapshot: 1,
        completedAt: null,
        certificateId: null,
        certificateNumber: null,
      },
      lessonProgress: [],
    });

    renderAt("/courses/production-payments");

    await user.click(await screen.findByRole("button", { name: /Buy Course & Enroll/i }));
    await user.click(await screen.findByRole("button", { name: /Approve Sandbox Payment/i }));

    expect(
      await screen.findByText(/HMAC Signatures/i, undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
  });

  it("renders Teacher Earnings summary on /teacher/dashboard and Admin Billing console on /admin/billing", async () => {
    const user = userEvent.setup();

    useAuthStore.setState({
      accessToken: "mock-token",
      user: makeUser({
        capabilities: { learner: true, teacher: true },
        teacherStatus: "approved",
        adminRole: "super_admin",
      }),
      isInitialized: true,
    });

    const earningsSummary: TeacherEarningsSummaryDto = {
      currency: "INR",
      totalGrossRevenue: 1000,
      totalPlatformFees: 200,
      totalNetEarnings: 800,
      totalPaidOut: 300,
      availableBalance: 500,
      commissionPercent: 20,
      courseBreakdown: [
        {
          courseId: "course-paid-1",
          courseTitle: "Production Payments & Ledgers",
          grossRevenue: 1000,
          platformFees: 200,
          netEarnings: 800,
          paidOrdersCount: 2,
          refundedOrdersCount: 0,
          currency: "INR",
        },
      ],
      payouts: [],
    };

    vi.spyOn(teacherService, "getMyTeacherProfile").mockResolvedValue({
      id: "tp-1",
      userId: "user-1",
      displayName: "Prof. Amina",
      headline: "Architect",
      bio: "Bio",
      expertiseAreas: ["Architecture"],
      languages: ["English"],
      qualificationsSummary: "M.Tech",
      isVerifiedEducator: true,
      approvedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    vi.spyOn(courseService, "listTeacherCourses").mockResolvedValue([]);
    vi.spyOn(billingService, "getTeacherEarnings").mockResolvedValue(earningsSummary);

    const { unmount } = renderAt("/teacher/dashboard");
    expect(await screen.findByText(/₹800/i)).toBeInTheDocument();
    expect(screen.getByText(/₹500/i)).toBeInTheDocument();
    unmount();

    vi.spyOn(billingService, "getBillingPlans").mockResolvedValue(SAMPLE_CONFIG);
    vi.spyOn(billingService, "listAdminPayments").mockResolvedValue([]);
    vi.spyOn(billingService, "listAdminPayouts").mockResolvedValue([]);
    vi.spyOn(adminService, "listCoupons").mockResolvedValue([]);
    vi.spyOn(adminService, "listInstitutionalInquiries").mockResolvedValue([]);
    const updateSpy = vi
      .spyOn(billingService, "updateAdminBillingSettings")
      .mockResolvedValue({ ...SAMPLE_CONFIG, proMonthlyInr: 139 });

    renderAt("/admin/billing");
    expect(await screen.findByRole("heading", { name: /Payments & Coupons/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Plan Pricing & Commission/i }));
    await user.click(screen.getByRole("button", { name: /Save Pricing & Commission/i }));
    expect(updateSpy).toHaveBeenCalled();
  });

  it("opens Razorpay Standard Checkout when Razorpay session is returned and verifies callback", async () => {
    const user = userEvent.setup();

    useAuthStore.setState({
      accessToken: "mock-token",
      user: makeUser(),
      isInitialized: true,
    });

    vi.spyOn(courseService, "getPublicCourseDetail").mockResolvedValue(PAID_COURSE);
    vi.spyOn(learningService, "listMyEnrollments").mockResolvedValue([]);

    const razorpayOrder: CheckoutOrderPayloadDto = {
      payment: {
        id: "pay-rzp-ui-1",
        invoiceNumber: "INV-2026-RZP01",
        userId: "user-1",
        itemType: "course_purchase",
        courseId: "course-paid-1",
        courseTitle: "Production Payments & Ledgers",
        courseSlug: "production-payments",
        planCode: null,
        teacherId: "teacher-1",
        originalAmount: 500,
        grossAmount: 500,
        amountSubunits: 50000,
        discountAmount: 0,
        couponCode: null,
        platformFeeAmount: 100,
        teacherNetAmount: 400,
        currency: "INR",
        provider: "razorpay",
        mode: "test",
        providerOrderId: "order_RzpUi001",
        providerPaymentId: null,
        status: "created",
        failureReason: null,
        refundedAt: null,
        refundReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      provider: "razorpay",
      mode: "test",
      razorpay: {
        keyId: "rzp_test_uiKey123",
        orderId: "order_RzpUi001",
        amountSubunits: 50000,
        currency: "INR",
        name: "SkillSphere AI",
        description: "Production Payments & Ledgers",
        prefill: { name: "Amina Learner", email: "amina@example.com" },
        notes: { internalPaymentId: "pay-rzp-ui-1" },
        mode: "test",
      },
    };

    vi.spyOn(billingService, "createCheckoutOrder").mockResolvedValue(razorpayOrder);
    const verifySpy = vi.spyOn(billingService, "verifyPaymentCallback").mockResolvedValue({
      payment: {
        ...razorpayOrder.payment,
        providerPaymentId: "pay_RzpUiSuccess1",
        status: "captured",
      },
      enrolledCourseSlug: "production-payments",
    });

    vi.spyOn(learningService, "getCoursePlayer").mockResolvedValue({
      course: PAID_COURSE,
      enrollment: {
        id: "enr-1",
        userId: "user-1",
        courseId: "course-paid-1",
        status: "active",
        enrolledAt: new Date().toISOString(),
        lastAccessedAt: new Date().toISOString(),
        lastLessonId: "les-1",
        progressPercent: 0,
        completedLessonsCount: 0,
        totalLessonsSnapshot: 1,
        completedAt: null,
        certificateId: null,
        certificateNumber: null,
      },
      lessonProgress: [],
    });

    (
      window as Window & {
        Razorpay?: new (options: {
          handler?: (payload: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => void;
        }) => { open: () => void; on: () => void };
      }
    ).Razorpay = class MockRazorpay {
      constructor(
        private readonly opts: {
          handler?: (p: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => void;
        },
      ) {}
      public on() {}
      public open() {
        this.opts.handler?.({
          razorpay_payment_id: "pay_RzpUiSuccess1",
          razorpay_order_id: "order_RzpUi001",
          razorpay_signature: "sig_rzp_ui_valid",
        });
      }
    };

    renderAt("/courses/production-payments");

    await user.click(await screen.findByRole("button", { name: /Buy Course & Enroll/i }));
    expect(await screen.findByText(/RAZORPAY TEST MODE/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Proceed to Payment/i }));

    expect(verifySpy).toHaveBeenCalledWith({
      orderId: "pay-rzp-ui-1",
      providerOrderId: "order_RzpUi001",
      providerPaymentId: "pay_RzpUiSuccess1",
      providerSignature: "sig_rzp_ui_valid",
      simulateFailure: false,
      failureReason: "",
    });
    expect(
      await screen.findByText(/HMAC Signatures/i, undefined, { timeout: 5000 }),
    ).toBeInTheDocument();

    delete (window as { Razorpay?: unknown }).Razorpay;
  });
});
