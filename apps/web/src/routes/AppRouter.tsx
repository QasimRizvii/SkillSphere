import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { LandingPage } from "@/pages/public/LandingPage";
import { LoadingPage } from "@/pages/public/LoadingPage";
import { NotFoundPage } from "@/pages/public/NotFoundPage";
import { GuestOnlyRoute } from "@/routes/GuestOnlyRoute";
import { ProtectedRoute } from "@/routes/ProtectedRoute";

const AboutPage = lazy(() =>
  import("@/pages/public/AboutPage").then((m) => ({ default: m.AboutPage })),
);
const ContactPage = lazy(() =>
  import("@/pages/public/ContactPage").then((m) => ({ default: m.ContactPage })),
);
const CoursesPage = lazy(() =>
  import("@/pages/public/CoursesPage").then((m) => ({ default: m.CoursesPage })),
);
const CourseDetailPage = lazy(() =>
  import("@/pages/public/CourseDetailPage").then((m) => ({ default: m.CourseDetailPage })),
);
const CertificateVerificationPage = lazy(() =>
  import("@/pages/public/CertificateVerificationPage").then((m) => ({
    default: m.CertificateVerificationPage,
  })),
);
const CoursePlayerPage = lazy(() =>
  import("@/pages/learning/CoursePlayerPage").then((m) => ({ default: m.CoursePlayerPage })),
);
const FaqPage = lazy(() => import("@/pages/public/FaqPage").then((m) => ({ default: m.FaqPage })));
const HowItWorksPage = lazy(() =>
  import("@/pages/public/HowItWorksPage").then((m) => ({ default: m.HowItWorksPage })),
);
const PricingPage = lazy(() =>
  import("@/pages/public/PricingPage").then((m) => ({ default: m.PricingPage })),
);
const TeachPage = lazy(() =>
  import("@/pages/public/TeachPage").then((m) => ({ default: m.TeachPage })),
);
const TermsPage = lazy(() =>
  import("@/pages/public/TermsPage").then((m) => ({ default: m.TermsPage })),
);
const PrivacyPage = lazy(() =>
  import("@/pages/public/PrivacyPage").then((m) => ({ default: m.PrivacyPage })),
);
const RefundPolicyPage = lazy(() =>
  import("@/pages/public/RefundPolicyPage").then((m) => ({ default: m.RefundPolicyPage })),
);
const TeacherAgreementPage = lazy(() =>
  import("@/pages/public/TeacherAgreementPage").then((m) => ({
    default: m.TeacherAgreementPage,
  })),
);
const CopyrightPolicyPage = lazy(() =>
  import("@/pages/public/CopyrightPolicyPage").then((m) => ({
    default: m.CopyrightPolicyPage,
  })),
);
const InstitutionalPage = lazy(() =>
  import("@/pages/public/InstitutionalPage").then((m) => ({ default: m.InstitutionalPage })),
);
const LoginPage = lazy(() =>
  import("@/pages/auth/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import("@/pages/auth/RegisterPage").then((m) => ({ default: m.RegisterPage })),
);
const ForgotPasswordPage = lazy(() =>
  import("@/pages/auth/ForgotPasswordPage").then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import("@/pages/auth/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage })),
);
const VerifyEmailPage = lazy(() =>
  import("@/pages/auth/VerifyEmailPage").then((m) => ({ default: m.VerifyEmailPage })),
);
const DashboardPage = lazy(() =>
  import("@/pages/learner/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const MyLearningPage = lazy(() =>
  import("@/pages/learner/MyLearningPage").then((m) => ({ default: m.MyLearningPage })),
);
const AiHubPage = lazy(() =>
  import("@/pages/learner/AiHubPage").then((m) => ({ default: m.AiHubPage })),
);
const LiveClassesPage = lazy(() =>
  import("@/pages/community/LiveClassesPage").then((m) => ({ default: m.LiveClassesPage })),
);
const MessagesPage = lazy(() =>
  import("@/pages/community/MessagesPage").then((m) => ({ default: m.MessagesPage })),
);
const BillingPage = lazy(() =>
  import("@/pages/learner/BillingPage").then((m) => ({ default: m.BillingPage })),
);
const PaymentResultPage = lazy(() =>
  import("@/pages/learner/PaymentResultPage").then((m) => ({ default: m.PaymentResultPage })),
);
const AdminPortalPage = lazy(() =>
  import("@/pages/admin/AdminPortalPage").then((m) => ({
    default: m.AdminPortalPage,
  })),
);
const ProfilePage = lazy(() =>
  import("@/pages/learner/ProfilePage").then((m) => ({ default: m.ProfilePage })),
);
const TeacherApplicationPage = lazy(() =>
  import("@/pages/teacher/TeacherApplicationPage").then((m) => ({
    default: m.TeacherApplicationPage,
  })),
);
const TeacherDashboardPage = lazy(() =>
  import("@/pages/teacher/TeacherDashboardPage").then((m) => ({
    default: m.TeacherDashboardPage,
  })),
);
const CourseEditorPage = lazy(() =>
  import("@/pages/teacher/CourseEditorPage").then((m) => ({
    default: m.CourseEditorPage,
  })),
);

export function AppRoutes() {
  return (
    <MainLayout>
      <Suspense fallback={<LoadingPage />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route path="/courses/:slug" element={<CourseDetailPage />} />
          <Route
            path="/certificates/:certificateNumber"
            element={<CertificateVerificationPage />}
          />
          <Route path="/verify" element={<CertificateVerificationPage />} />
          <Route path="/teach" element={<TeachPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
          <Route path="/teacher-agreement" element={<TeacherAgreementPage />} />
          <Route path="/copyright-policy" element={<CopyrightPolicyPage />} />
          <Route path="/institutional" element={<InstitutionalPage />} />

          <Route
            path="/login"
            element={
              <GuestOnlyRoute>
                <LoginPage />
              </GuestOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnlyRoute>
                <RegisterPage />
              </GuestOnlyRoute>
            }
          />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-learning"
            element={
              <ProtectedRoute requiredCapability="learner">
                <MyLearningPage />
              </ProtectedRoute>
            }
          />
          <Route path="/ai-hub" element={<AiHubPage />} />
          <Route path="/live-classes" element={<LiveClassesPage />} />
          <Route
            path="/messages"
            element={
              <ProtectedRoute>
                <MessagesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/learn/:courseSlug"
            element={
              <ProtectedRoute requiredCapability="learner">
                <CoursePlayerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teach/apply"
            element={
              <ProtectedRoute>
                <TeacherApplicationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/dashboard"
            element={
              <ProtectedRoute requiredCapability="teacher">
                <TeacherDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/courses/new"
            element={
              <ProtectedRoute requiredCapability="teacher">
                <CourseEditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/courses/:courseId/edit"
            element={
              <ProtectedRoute requiredCapability="teacher">
                <CourseEditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireAdmin>
                <AdminPortalPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/teacher-applications"
            element={
              <ProtectedRoute requiredPermission="teachers:manage">
                <AdminPortalPage initialSection="teachers" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses"
            element={
              <ProtectedRoute requiredPermission="courses:manage">
                <AdminPortalPage initialSection="courses" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses/new"
            element={
              <ProtectedRoute requiredPermission="courses:manage">
                <CourseEditorPage mode="admin" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses/:courseId/edit"
            element={
              <ProtectedRoute requiredPermission="courses:manage">
                <CourseEditorPage mode="admin" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing"
            element={
              <ProtectedRoute>
                <BillingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payments/success"
            element={
              <ProtectedRoute>
                <PaymentResultPage outcome="success" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payments/failure"
            element={
              <ProtectedRoute>
                <PaymentResultPage outcome="failure" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/billing"
            element={
              <ProtectedRoute requiredPermission="finance:manage">
                <AdminPortalPage initialSection="finance" />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </MainLayout>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
