import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  hasAdminPermission,
  type AdminAiOverviewDto,
  type AdminAuditLogDto,
  type AdminBroadcastNotificationSummaryDto,
  type AdminCertificateSummaryDto,
  type AdminOverviewDto,
  type AdminPermission,
  type AdminRole,
  type AdminSystemHealthDto,
  type AdminTeacherDirectoryItemDto,
  type AdminUserDetailDto,
  type AdminUserSummaryDto,
  type BillingPlanConfigDto,
  type CategoryDto,
  type CommunityReportDto,
  type ContactSubmissionDto,
  type CouponDto,
  type CourseDetailDto,
  type CourseReportDto,
  type CourseSummaryDto,
  type FeatureFlagDto,
  type FeatureFlagKey,
  type InstitutionalInquiryDto,
  type MarketingCampaignDto,
  type PaymentRecordDto,
  type PlatformCmsContentDto,
  type PlatformCmsStateDto,
  type PlatformSettingsDto,
  type TeacherApplicationDto,
  type TeacherPayoutDto,
} from "@skillsphere/shared-types";
import {
  BarChart3,
  BookOpen,
  Cpu,
  CreditCard,
  Globe2,
  GraduationCap,
  Lock,
  Megaphone,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Sliders,
  SlidersHorizontal,
  Sun,
  Users,
  X,
} from "lucide-react";
import { AdminCoursePreviewModal } from "@/components/admin/AdminCoursePreviewModal";
import { AdminCoursesPanel } from "@/components/admin/AdminCoursesPanel";
import { AdminAiPanel, AdminFeaturesPanel } from "@/components/admin/AdminFeaturesAndAiPanel";
import {
  AdminFinancePanel,
  AdminMarketingPanel,
} from "@/components/admin/AdminFinanceMarketingPanel";
import { AdminOverviewPanel } from "@/components/admin/AdminOverviewPanel";
import {
  AdminSecurityPanel,
  AdminSettingsPanel,
  AdminSystemHealthPanel,
} from "@/components/admin/AdminSettingsSecuritySystemPanel";
import { AdminStudentsPanel } from "@/components/admin/AdminStudentsPanel";
import { AdminTeachersPanel } from "@/components/admin/AdminTeachersPanel";
import { AdminUserGovernanceModal } from "@/components/admin/AdminUserGovernanceModal";
import { AdminWebsitePanel } from "@/components/admin/AdminWebsitePanel";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  broadcastAdminNotification,
  createAdminAccount,
  createCoupon,
  createMarketingCampaign,
  deleteAdminCourse,
  deleteAdminUserAccount,
  deleteCoupon,
  deleteMarketingCampaign,
  getAdminAiOverview,
  getAdminCmsState,
  getAdminOverview,
  getAdminSettings,
  getAdminStudioCourseDetail,
  getAdminSystemHealth,
  getAdminUserDetail,
  listAdminAuditLogs,
  listAdminCertificates,
  listAdminStudioCourses,
  listAdminTeachers,
  listAdminUsers,
  listContactSubmissions,
  listCoupons,
  listFeatureFlags,
  listInstitutionalInquiries,
  listMarketingCampaigns,
  listRecentBroadcasts,
  publishAdminCms,
  publishAdminCourse,
  restoreAdminCourse,
  revokeAdminUserSession,
  revokeAllAdminUserSessions,
  unpublishAdminCourse,
  archiveAdminCourse,
  updateAdminCertificateStatus,
  updateAdminCmsDraft,
  updateAdminCourse,
  updateAdminCourseDiscount,
  updateAdminSettings,
  updateAdminUserAiQuota,
  updateAdminUserEnrollmentStatus,
  updateAdminUserRole,
  updateAdminUserStatus,
  updateContactSubmission,
  updateCoupon,
  updateFeatureFlag,
  updateInstitutionalInquiry,
  updateMarketingCampaign,
  updateTeacherCommission,
} from "@/services/adminService";
import { ApiClientError } from "@/services/apiClient";
import {
  createAdminPayout,
  getBillingPlans,
  listAdminPayments,
  listAdminPayouts,
  refundAdminPayment,
  updateAdminBillingSettings,
} from "@/services/billingService";
import {
  listAdminCommunityReports,
  resolveAdminCommunityReport,
} from "@/services/communityService";
import {
  createAdminCategory,
  deleteAdminCategory,
  listAdminCategories,
  listAdminCourseReports,
  moderateAdminCourse,
  resolveAdminCourseReport,
  updateAdminCategory,
} from "@/services/courseService";
import {
  downloadApplicationDocument,
  listAdminTeacherApplications,
  reviewAdminTeacherApplication,
} from "@/services/teacherService";
import { useAuthStore } from "@/store/authStore";
import { usePlatformStore } from "@/store/platformStore";
import { cn } from "@/utils/cn";

export type AdminSectionId =
  | "overview"
  | "website"
  | "courses"
  | "students"
  | "teachers"
  | "features"
  | "ai"
  | "finance"
  | "marketing"
  | "settings"
  | "security"
  | "system";

interface NavSectionDef {
  id: AdminSectionId;
  label: string;
  group: string;
  permission: AdminPermission;
  icon: typeof BarChart3;
}

const ADMIN_SECTIONS: NavSectionDef[] = [
  {
    id: "overview",
    label: "Dashboard",
    group: "Overview",
    permission: "analytics:read",
    icon: BarChart3,
  },
  {
    id: "website",
    label: "Website & Support",
    group: "Content & Users",
    permission: "website:manage",
    icon: Globe2,
  },
  {
    id: "courses",
    label: "Courses & Reports",
    group: "Content & Users",
    permission: "courses:manage",
    icon: BookOpen,
  },
  {
    id: "students",
    label: "Students & Certs",
    group: "Content & Users",
    permission: "students:manage",
    icon: Users,
  },
  {
    id: "teachers",
    label: "Teachers & Splits",
    group: "Content & Users",
    permission: "teachers:manage",
    icon: GraduationCap,
  },
  {
    id: "finance",
    label: "Payments & Coupons",
    group: "Growth & Finance",
    permission: "finance:manage",
    icon: CreditCard,
  },
  {
    id: "marketing",
    label: "Marketing & Alerts",
    group: "Growth & Finance",
    permission: "marketing:manage",
    icon: Megaphone,
  },
  {
    id: "features",
    label: "Feature Flags",
    group: "Platform & Ops",
    permission: "features:manage",
    icon: SlidersHorizontal,
  },
  { id: "ai", label: "AI Management", group: "Platform & Ops", permission: "ai:manage", icon: Cpu },
  {
    id: "settings",
    label: "Platform Settings",
    group: "Platform & Ops",
    permission: "settings:manage",
    icon: Sliders,
  },
  {
    id: "security",
    label: "Security & Admins",
    group: "Platform & Ops",
    permission: "security:manage",
    icon: Lock,
  },
  {
    id: "system",
    label: "System Health",
    group: "Platform & Ops",
    permission: "system:manage",
    icon: Server,
  },
];

type PendingConfirm = {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
} | null;

export function AdminPortalPage({ initialSection }: { initialSection?: AdminSectionId }) {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const refreshPlatformConfig = usePlatformStore((s) => s.refreshPlatformConfig);
  const [isDarkTheme, setIsDarkTheme] = useState(
    () => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark",
  );
  const toggleAdminTheme = () => {
    const next = isDarkTheme ? "light" : "dark";
    setIsDarkTheme(!isDarkTheme);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next;
    }
    if (typeof window !== "undefined") {
      window.localStorage.setItem("skillsphere.theme", next);
    }
    if (user) {
      setUser({ ...user, themePreference: next });
    }
  };
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const availableSections = useMemo(
    () => ADMIN_SECTIONS.filter((sec) => hasAdminPermission(user, sec.permission)),
    [user],
  );

  const requestedSection =
    (searchParams.get("section") as AdminSectionId | null) ?? initialSection ?? null;
  const activeSection: AdminSectionId =
    requestedSection && availableSections.some((s) => s.id === requestedSection)
      ? requestedSection
      : (availableSections[0]?.id ?? "overview");

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);

  const [overview, setOverview] = useState<AdminOverviewDto | null>(null);
  const [courses, setCourses] = useState<CourseSummaryDto[]>([]);
  const [courseSearch, setCourseSearch] = useState("");
  const [courseStatusFilter, setCourseStatusFilter] = useState("all");
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [courseReports, setCourseReports] = useState<CourseReportDto[]>([]);
  const [communityReports, setCommunityReports] = useState<CommunityReportDto[]>([]);
  const [previewCourse, setPreviewCourse] = useState<CourseDetailDto | null>(null);

  const [users, setUsers] = useState<AdminUserSummaryDto[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<
    "all" | "student" | "teacher" | "admin" | "super_admin"
  >("all");
  const [userStatusFilter, setUserStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const [selectedUser, setSelectedUser] = useState<AdminUserDetailDto | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [roleDraft, setRoleDraft] = useState<AdminRole>("none");
  const [permissionsDraft, setPermissionsDraft] = useState<AdminPermission[]>([]);
  const [teacherApprovedDraft, setTeacherApprovedDraft] = useState(false);
  const [certificates, setCertificates] = useState<AdminCertificateSummaryDto[]>([]);

  const [teacherApps, setTeacherApps] = useState<TeacherApplicationDto[]>([]);
  const [teachersDir, setTeachersDir] = useState<AdminTeacherDirectoryItemDto[]>([]);

  const [flags, setFlags] = useState<FeatureFlagDto[]>([]);
  const [aiOverview, setAiOverview] = useState<AdminAiOverviewDto | null>(null);

  const [billingConfig, setBillingConfig] = useState<BillingPlanConfigDto | null>(null);
  const [payments, setPayments] = useState<PaymentRecordDto[]>([]);
  const [payouts, setPayouts] = useState<TeacherPayoutDto[]>([]);
  const [coupons, setCoupons] = useState<CouponDto[]>([]);
  const [inquiries, setInquiries] = useState<InstitutionalInquiryDto[]>([]);

  const [campaigns, setCampaigns] = useState<MarketingCampaignDto[]>([]);
  const [broadcasts, setBroadcasts] = useState<AdminBroadcastNotificationSummaryDto[]>([]);

  const [cmsState, setCmsState] = useState<PlatformCmsStateDto | null>(null);
  const [cmsDraft, setCmsDraft] = useState<PlatformCmsContentDto | null>(null);
  const [showCmsPreview, setShowCmsPreview] = useState(false);
  const [contacts, setContacts] = useState<ContactSubmissionDto[]>([]);

  const [settings, setSettings] = useState<PlatformSettingsDto | null>(null);
  const [adminsList, setAdminsList] = useState<AdminUserSummaryDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogDto[]>([]);
  const [systemHealth, setSystemHealth] = useState<AdminSystemHealthDto | null>(null);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setSection = (sec: AdminSectionId) => {
    setSidebarOpen(false);
    if (location.pathname !== "/admin") {
      navigate(`/admin?section=${sec}`);
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.set("section", sec);
    setSearchParams(next, { replace: true });
  };

  const runAction = async (fn: () => Promise<void>, successMessage?: string) => {
    setError(null);
    setNotice(null);
    setIsBusy(true);
    try {
      await fn();
      if (successMessage) setNotice(successMessage);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Operation failed.");
    } finally {
      setIsBusy(false);
    }
  };

  const loadSectionData = useCallback(
    async (sec: AdminSectionId) => {
      if (!user) return;
      setIsLoading(true);
      setError(null);
      try {
        if (sec === "overview" && hasAdminPermission(user, "analytics:read")) {
          setOverview(await getAdminOverview(rangeDays));
        } else if (sec === "website" && hasAdminPermission(user, "website:manage")) {
          const [cmsRes, contactsRes] = await Promise.all([
            getAdminCmsState(),
            listContactSubmissions(),
          ]);
          setCmsState(cmsRes);
          setCmsDraft(cmsRes.draft);
          setContacts(contactsRes);
        } else if (sec === "courses" && hasAdminPermission(user, "courses:manage")) {
          const [courseRes, catRes, cReports, commReports] = await Promise.all([
            listAdminStudioCourses({
              status: courseStatusFilter as "all",
              q: courseSearch,
              limit: 30,
            }),
            listAdminCategories(),
            listAdminCourseReports(),
            listAdminCommunityReports(),
          ]);
          setCourses(courseRes.items);
          setCategories(catRes);
          setCourseReports(cReports.items);
          setCommunityReports(commReports);
        } else if (sec === "students" && hasAdminPermission(user, "students:manage")) {
          const [uRes, certRes] = await Promise.all([
            listAdminUsers({
              q: userSearch,
              role: userRoleFilter,
              status: userStatusFilter,
              limit: 30,
            }),
            listAdminCertificates(),
          ]);
          setUsers(uRes.items);
          setCertificates(certRes);
        } else if (sec === "teachers" && hasAdminPermission(user, "teachers:manage")) {
          const [appsRes, dirRes] = await Promise.all([
            listAdminTeacherApplications({ status: "all", limit: 30 }),
            listAdminTeachers(),
          ]);
          setTeacherApps(appsRes.items);
          setTeachersDir(dirRes);
        } else if (sec === "features" && hasAdminPermission(user, "features:manage")) {
          setFlags(await listFeatureFlags());
        } else if (sec === "ai" && hasAdminPermission(user, "ai:manage")) {
          setAiOverview(await getAdminAiOverview());
        } else if (sec === "finance" && hasAdminPermission(user, "finance:manage")) {
          const [plansRes, payRes, poRes, coupRes, inqRes] = await Promise.all([
            getBillingPlans(),
            listAdminPayments(),
            listAdminPayouts(),
            listCoupons(),
            listInstitutionalInquiries(),
          ]);
          setBillingConfig(plansRes);
          setPayments(payRes);
          setPayouts(poRes);
          setCoupons(coupRes);
          setInquiries(inqRes);
        } else if (sec === "marketing" && hasAdminPermission(user, "marketing:manage")) {
          const [campRes, brRes] = await Promise.all([
            listMarketingCampaigns(),
            listRecentBroadcasts(),
          ]);
          setCampaigns(campRes);
          setBroadcasts(brRes);
        } else if (sec === "settings" && hasAdminPermission(user, "settings:manage")) {
          setSettings(await getAdminSettings());
        } else if (sec === "security" && hasAdminPermission(user, "security:manage")) {
          const [adRes, saRes, logsRes] = await Promise.all([
            listAdminUsers({ role: "admin", limit: 30 }),
            listAdminUsers({ role: "super_admin", limit: 20 }),
            listAdminAuditLogs({ limit: 40 }),
          ]);
          setAdminsList([...saRes.items, ...adRes.items]);
          setAuditLogs(logsRes.items);
        } else if (sec === "system" && hasAdminPermission(user, "system:manage")) {
          setSystemHealth(await getAdminSystemHealth());
        }
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Could not load admin module data.");
      } finally {
        setIsLoading(false);
      }
    },
    [
      user,
      rangeDays,
      courseSearch,
      courseStatusFilter,
      userSearch,
      userRoleFilter,
      userStatusFilter,
    ],
  );

  useEffect(() => {
    void loadSectionData(activeSection);
  }, [activeSection, loadSectionData]);

  const handleOpenUser = async (userId: string) => {
    await runAction(async () => {
      const detail = await getAdminUserDetail(userId);
      setSelectedUser(detail);
      setRoleDraft(detail.user.adminRole);
      setPermissionsDraft(detail.user.adminPermissions);
      setTeacherApprovedDraft(detail.user.capabilities.teacher);
      setSuspendReason("");
    });
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    if (hasAdminPermission(user, "students:manage")) {
      setUserSearch(q);
      setSection("students");
    } else if (hasAdminPermission(user, "courses:manage")) {
      setCourseSearch(q);
      setSection("courses");
    }
  };

  const groups = useMemo(() => {
    const map = new Map<string, NavSectionDef[]>();
    for (const s of availableSections) {
      const arr = map.get(s.group) ?? [];
      arr.push(s);
      map.set(s.group, arr);
    }
    return [...map.entries()];
  }, [availableSections]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-surface-bg">
      <PageMeta
        title="Admin Control Panel"
        description="Centralized SkillSphere administration portal for website CMS, courses, students, teachers, features, AI, finance, marketing, security, and system operations."
      />

      <div className="mx-auto flex max-w-[1440px]">
        {/* Mobile Sidebar Overlay */}
        {sidebarOpen ? (
          <div
            className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        ) : null}

        {/* Left Sidebar Navigation */}
        <aside
          aria-label="Admin Portal Sidebar"
          className={cn(
            "fixed inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-border-subtle bg-surface-card p-4 transition-transform lg:static lg:block lg:translate-x-0",
            sidebarOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-primary/15 text-brand-primary">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-text-main">SkillSphere Admin</p>
                <p className="text-[10px] text-text-secondary">
                  {user?.adminRole === "super_admin" ? "Super Admin · Full" : "Scoped Admin"}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="rounded-lg p-1 text-text-secondary lg:hidden"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="mt-4 space-y-5">
            {groups.map(([groupName, items]) => (
              <div key={groupName}>
                <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                  {groupName}
                </p>
                <ul className="space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = item.id === activeSection;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => setSection(item.id)}
                          className={cn(
                            "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition",
                            active
                              ? "bg-brand-primary text-white shadow-sm"
                              : "text-text-secondary hover:bg-surface-muted hover:text-text-main",
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        {/* Main Workspace */}
        <div className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {/* Top Admin Bar */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-card p-3.5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                className="rounded-lg border border-border-subtle p-2 text-text-main lg:hidden"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open admin sidebar"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-extrabold text-text-main">
                    {ADMIN_SECTIONS.find((s) => s.id === activeSection)?.label ?? "Admin Portal"}
                  </h1>
                  <Badge tone="violet">
                    {user?.adminRole === "super_admin" ? "Super Admin" : "Admin"}
                  </Badge>
                </div>
                <p className="text-[11px] text-text-secondary">
                  Centralized governance workspace · All changes persist live to MongoDB &amp; audit
                  logs.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <form onSubmit={handleGlobalSearchSubmit} className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-text-secondary"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Quick search user or course..."
                  aria-label="Quick search user or course"
                  className="h-8 w-52 rounded-lg border border-border-subtle bg-surface-bg pl-8 pr-3 text-xs text-text-main focus:border-brand-primary focus:outline-none"
                />
              </form>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleAdminTheme}
                aria-label="Toggle color theme"
              >
                {isDarkTheme ? (
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading}
                onClick={() => void loadSectionData(activeSection)}
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", isLoading ? "animate-spin" : "")}
                  aria-hidden="true"
                />
                Refresh
              </Button>
            </div>
          </div>

          {notice ? (
            <div
              role="status"
              className="mb-4 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
            >
              {notice}
            </div>
          ) : null}
          {error ? (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          ) : null}

          {availableSections.length === 0 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="font-bold">No Admin Modules Assigned Yet</p>
              <p className="mt-1 text-xs">
                Your administrator account currently has no active workspace permissions assigned.
                Ask a Super Admin to grant the required module permissions in Security &amp; Admins.
              </p>
            </div>
          ) : null}

          {availableSections.length === 0 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="font-bold">No Admin Modules Assigned Yet</p>
              <p className="mt-1 text-xs">
                Your administrator account currently has no active workspace permissions assigned.
                Ask a Super Admin to grant the required module permissions in Security &amp; Admins.
              </p>
            </div>
          ) : null}

          {activeSection === "overview" && overview ? (
            <AdminOverviewPanel
              overview={overview}
              rangeDays={rangeDays}
              onRangeChange={(d) => setRangeDays(d)}
              onJumpSection={(s) => setSection(s as AdminSectionId)}
            />
          ) : null}

          {activeSection === "website" && cmsDraft ? (
            <AdminWebsitePanel
              cmsDraft={cmsDraft}
              cmsState={cmsState}
              contacts={contacts}
              busy={isBusy}
              onChange={setCmsDraft}
              onPreview={() => setShowCmsPreview(true)}
              onSaveDraft={() =>
                void runAction(async () => {
                  const updated = await updateAdminCmsDraft(cmsDraft);
                  setCmsState(updated);
                  setCmsDraft(updated.draft);
                }, "CMS draft saved cleanly.")
              }
              onPublishLive={() =>
                void runAction(async () => {
                  const updated = await publishAdminCms();
                  setCmsState(updated);
                  setCmsDraft(updated.draft);
                  await refreshPlatformConfig();
                }, "Website content & SEO published live.")
              }
              onUpdateContact={(id, status) =>
                void runAction(async () => {
                  const updated = await updateContactSubmission(id, {
                    status,
                    resolutionNotes: "",
                  });
                  setContacts((prev) => prev.map((c) => (c.id === id ? updated : c)));
                }, `Support ticket marked ${status}.`)
              }
            />
          ) : null}

          {activeSection === "courses" ? (
            <AdminCoursesPanel
              courses={courses}
              categories={categories}
              courseReports={courseReports}
              communityReports={communityReports}
              search={courseSearch}
              statusFilter={courseStatusFilter}
              busy={isBusy}
              onSearchChange={setCourseSearch}
              onStatusFilterChange={setCourseStatusFilter}
              onFilterSubmit={() => void loadSectionData("courses")}
              onPreviewCourse={(courseId) =>
                void runAction(async () => {
                  setPreviewCourse(await getAdminStudioCourseDetail(courseId));
                })
              }
              onCourseAction={(course, action) => {
                if (action === "delete") {
                  setPendingConfirm({
                    title: "Delete Course Permanently?",
                    body: `Permanently delete "${course.title}"? This action cannot be undone.`,
                    confirmLabel: "Delete Permanently",
                    onConfirm: async () => {
                      await runAction(async () => {
                        await deleteAdminCourse(course.id);
                        await loadSectionData("courses");
                      }, "Course deleted permanently.");
                    },
                  });
                  return;
                }
                void runAction(async () => {
                  if (action === "publish") await publishAdminCourse(course.id);
                  else if (action === "unpublish") await unpublishAdminCourse(course.id);
                  else if (action === "archive") await archiveAdminCourse(course.id);
                  else if (action === "restore") await restoreAdminCourse(course.id);
                  await loadSectionData("courses");
                }, `Course ${action}ed cleanly.`);
              }}
              onModerateCourse={(courseId, action, notes) =>
                void runAction(async () => {
                  await moderateAdminCourse(courseId, { action, notes: notes ?? "" });
                  await loadSectionData("courses");
                }, `Course moderation action "${action}" applied.`)
              }
              onAssignCourseCategory={async (courseId, categoryId) => {
                await runAction(async () => {
                  await updateAdminCourse(courseId, { categoryId });
                  await loadSectionData("courses");
                }, "Course category assigned cleanly.");
              }}
              onCreateCategory={async (inputOrName, legacyDescription) => {
                await runAction(async () => {
                  if (typeof inputOrName === "string") {
                    const slug = inputOrName
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, "");
                    await createAdminCategory({
                      name: inputOrName,
                      slug: slug || "category",
                      description: legacyDescription ?? "",
                      icon: "BookOpen",
                      parentId: null,
                      isActive: true,
                      displayOrder: categories.length,
                    });
                  } else {
                    await createAdminCategory(inputOrName);
                  }
                  await loadSectionData("courses");
                }, "Course category created.");
              }}
              onUpdateCategory={async (id, input) => {
                await runAction(async () => {
                  await updateAdminCategory(id, input);
                  await loadSectionData("courses");
                }, "Course category updated.");
              }}
              onToggleCategory={async (cat) => {
                await runAction(async () => {
                  await updateAdminCategory(cat.id, { isActive: !cat.isActive });
                  await loadSectionData("courses");
                }, "Category visibility updated.");
              }}
              onDeleteCategory={async (id, reassignToId) => {
                await runAction(
                  async () => {
                    await deleteAdminCategory(id, reassignToId);
                    await loadSectionData("courses");
                  },
                  reassignToId ? "Courses reassigned and category deleted." : "Category deleted.",
                );
              }}
              onResolveCourseReport={(reportId, status, notes) =>
                void runAction(async () => {
                  await resolveAdminCourseReport(reportId, {
                    status,
                    resolutionNotes: notes || "Reviewed by administrator.",
                  });
                  await loadSectionData("courses");
                }, `Course report marked ${status}.`)
              }
              onResolveCommunityReport={(reportId, status, notes) =>
                void runAction(async () => {
                  await resolveAdminCommunityReport(reportId, {
                    action: status === "resolved" ? "resolve" : "dismiss",
                    resolutionNotes: notes || "Reviewed by administrator.",
                  });
                  await loadSectionData("courses");
                }, `Community report marked ${status}.`)
              }
            />
          ) : null}

          {activeSection === "students" ? (
            <AdminStudentsPanel
              users={users}
              certificates={certificates}
              userSearch={userSearch}
              userRoleFilter={userRoleFilter}
              userStatusFilter={userStatusFilter}
              busy={isBusy}
              onUserSearchChange={setUserSearch}
              onUserRoleFilterChange={setUserRoleFilter}
              onUserStatusFilterChange={setUserStatusFilter}
              onApplyUserFilter={() => void loadSectionData("students")}
              onInspectUser={(id) => void handleOpenUser(id)}
              onCertificateStatus={(certNum, isValid, reason) => {
                if (!isValid) {
                  setPendingConfirm({
                    title: "Revoke Issued Certificate?",
                    body: `Revoking ${certNum} will mark it invalid on public verification and block PDF downloads.`,
                    confirmLabel: "Revoke Certificate",
                    onConfirm: async () => {
                      await runAction(async () => {
                        await updateAdminCertificateStatus(certNum, { isValid: false, reason });
                        await loadSectionData("students");
                      }, `Certificate ${certNum} revoked.`);
                    },
                  });
                  return;
                }
                void runAction(async () => {
                  await updateAdminCertificateStatus(certNum, { isValid: true, reason });
                  await loadSectionData("students");
                }, `Certificate ${certNum} restored.`);
              }}
            />
          ) : null}

          {activeSection === "teachers" ? (
            <AdminTeachersPanel
              applications={teacherApps}
              teachers={teachersDir}
              busy={isBusy}
              onReviewApplication={async (id, action, notes) => {
                await runAction(async () => {
                  await reviewAdminTeacherApplication(id, { action, notes });
                  await loadSectionData("teachers");
                }, `Application ${action} recorded.`);
              }}
              onDownloadDocument={(appId, docId, name) =>
                void runAction(async () => {
                  const blob = await downloadApplicationDocument(appId, docId);
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = name;
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  URL.revokeObjectURL(url);
                })
              }
              onUpdateTeacherCommission={(profileId, customCommissionPercent) =>
                void runAction(async () => {
                  setTeachersDir(await updateTeacherCommission(profileId, customCommissionPercent));
                }, "Teacher revenue commission split saved.")
              }
            />
          ) : null}

          {activeSection === "features" ? (
            <AdminFeaturesPanel
              flags={flags}
              busy={isBusy}
              onUpdateFlag={(key: FeatureFlagKey, patch) =>
                void runAction(async () => {
                  const updated = await updateFeatureFlag(key, patch);
                  setFlags((prev) => prev.map((f) => (f.key === key ? updated : f)));
                  await refreshPlatformConfig();
                }, `Feature flag "${key}" updated.`)
              }
            />
          ) : null}

          {activeSection === "ai" && aiOverview ? (
            <AdminAiPanel
              aiOverview={aiOverview}
              busy={isBusy}
              onSaveUserAiLimit={(userId, customDailyAiLimit) =>
                void runAction(async () => {
                  await updateAdminUserAiQuota(userId, customDailyAiLimit);
                  setAiOverview(await getAdminAiOverview());
                }, "Custom daily AI quota updated.")
              }
            />
          ) : null}

          {activeSection === "finance" ? (
            <AdminFinancePanel
              billingConfig={billingConfig}
              payments={payments}
              payouts={payouts}
              coupons={coupons}
              inquiries={inquiries}
              busy={isBusy}
              onSaveBillingSettings={async (input) => {
                await runAction(async () => {
                  setBillingConfig(await updateAdminBillingSettings(input));
                }, "Billing plans & commission settings saved.");
              }}
              onRefundPayment={(paymentId, reason, amount) =>
                setPendingConfirm({
                  title: amount
                    ? `Issue Partial Refund (${amount})?`
                    : "Issue Full Payment Refund?",
                  body: amount
                    ? "Issues a partial gateway refund for this transaction while keeping audit history intact."
                    : "Full refund reverses learner course/Pro access and cannot be undone automatically.",
                  confirmLabel: "Confirm Refund",
                  onConfirm: async () => {
                    await runAction(
                      async () => {
                        await refundAdminPayment(paymentId, reason, amount);
                        await loadSectionData("finance");
                      },
                      amount ? "Partial refund processed." : "Payment refunded and access revoked.",
                    );
                  },
                })
              }
              onCreatePayout={async (input) => {
                await runAction(async () => {
                  await createAdminPayout({ ...input, notes: "Processed via Admin Portal" });
                  await loadSectionData("finance");
                }, "Teacher payout recorded.");
              }}
              onCreateCoupon={async (input) => {
                await runAction(async () => {
                  await createCoupon({
                    ...input,
                    maxUses: null,
                    isActive: true,
                    expiresAt: null,
                  });
                  setCoupons(await listCoupons());
                }, `Coupon ${input.code} created.`);
              }}
              onToggleCoupon={(c) =>
                void runAction(async () => {
                  await updateCoupon(c.id, { isActive: !c.isActive });
                  setCoupons(await listCoupons());
                }, `Coupon ${c.code} updated.`)
              }
              onDeleteCoupon={(id) =>
                void runAction(async () => {
                  await deleteCoupon(id);
                  setCoupons((prev) => prev.filter((c) => c.id !== id));
                }, "Coupon deleted.")
              }
              onUpdateInquiry={(id, status) =>
                void runAction(async () => {
                  const updated = await updateInstitutionalInquiry(id, { status });
                  setInquiries((prev) => prev.map((i) => (i.id === id ? updated : i)));
                }, `Lead marked ${status}.`)
              }
            />
          ) : null}

          {activeSection === "marketing" ? (
            <AdminMarketingPanel
              campaigns={campaigns}
              broadcasts={broadcasts}
              busy={isBusy}
              onCreateCampaign={async (input) => {
                await runAction(async () => {
                  await createMarketingCampaign({
                    ...input,
                    emailSubject: "",
                    startsAt: null,
                    endsAt: null,
                  });
                  setCampaigns(await listMarketingCampaigns());
                }, "Campaign created.");
              }}
              onUpdateCampaignStatus={(id, status) =>
                void runAction(async () => {
                  const updated = await updateMarketingCampaign(id, { status });
                  setCampaigns((prev) => prev.map((c) => (c.id === id ? updated : c)));
                }, "Campaign status updated.")
              }
              onDeleteCampaign={(id) =>
                void runAction(async () => {
                  await deleteMarketingCampaign(id);
                  setCampaigns((prev) => prev.filter((c) => c.id !== id));
                }, "Campaign deleted.")
              }
              onSendBroadcast={async (input) => {
                await runAction(async () => {
                  await broadcastAdminNotification(input);
                  setBroadcasts(await listRecentBroadcasts());
                }, "Platform broadcast delivered.");
              }}
            />
          ) : null}

          {activeSection === "settings" && settings ? (
            <AdminSettingsPanel
              settings={settings}
              busy={isBusy}
              onChange={setSettings}
              onSave={() => {
                if (settings.maintenanceMode) {
                  setPendingConfirm({
                    title: "Enable Maintenance Mode?",
                    body: "Public and learner API traffic will return HTTP 503 Maintenance Mode until turned off.",
                    confirmLabel: "Save & Apply Settings",
                    onConfirm: async () => {
                      await runAction(async () => {
                        setSettings(await updateAdminSettings(settings));
                        await refreshPlatformConfig();
                      }, "Platform settings saved.");
                    },
                  });
                  return;
                }
                void runAction(async () => {
                  setSettings(await updateAdminSettings(settings));
                  await refreshPlatformConfig();
                }, "Platform settings saved.");
              }}
            />
          ) : null}

          {activeSection === "security" ? (
            <AdminSecurityPanel
              admins={adminsList}
              auditLogs={auditLogs}
              isSuperAdmin={user?.adminRole === "super_admin"}
              busy={isBusy}
              onCreateAdmin={async (input) => {
                await runAction(async () => {
                  await createAdminAccount(input);
                  await loadSectionData("security");
                }, `Administrator ${input.email} created.`);
              }}
              onInspectAdmin={(id) => void handleOpenUser(id)}
              onFilterAudit={(status, action) =>
                void runAction(async () => {
                  const res = await listAdminAuditLogs({ status, action, limit: 40 });
                  setAuditLogs(res.items);
                })
              }
            />
          ) : null}

          {activeSection === "system" && systemHealth ? (
            <AdminSystemHealthPanel
              system={systemHealth}
              onRefresh={() => void loadSectionData("system")}
            />
          ) : null}
        </div>
      </div>

      {/* Preview & Governance Modals */}
      <AdminCoursePreviewModal
        course={previewCourse}
        busy={isBusy}
        onClose={() => setPreviewCourse(null)}
        onPublish={(c) =>
          void runAction(async () => {
            await publishAdminCourse(c.id);
            setPreviewCourse(null);
            await loadSectionData("courses");
          }, "Course published.")
        }
        onUpdateDiscount={(courseId, discountPercent) =>
          void runAction(async () => {
            setPreviewCourse(await updateAdminCourseDiscount(courseId, discountPercent));
            await loadSectionData("courses");
          }, "Course discount applied.")
        }
      />

      <AdminUserGovernanceModal
        selectedUser={selectedUser}
        currentUser={user}
        busy={isBusy}
        suspendReason={suspendReason}
        roleDraft={roleDraft}
        permissionsDraft={permissionsDraft}
        teacherApprovedDraft={teacherApprovedDraft}
        onSuspendReasonChange={setSuspendReason}
        onRoleDraftChange={setRoleDraft}
        onPermissionsDraftChange={setPermissionsDraft}
        onTeacherApprovedChange={setTeacherApprovedDraft}
        onClose={() => setSelectedUser(null)}
        onSuspendOrRestore={(targetStatus) => {
          if (!selectedUser) return;
          const uid = selectedUser.user.id;
          if (targetStatus === "suspended") {
            setPendingConfirm({
              title: "Suspend User Account?",
              body: `Suspending ${selectedUser.user.email} immediately revokes all active sessions.`,
              confirmLabel: "Suspend Account",
              onConfirm: async () => {
                await runAction(async () => {
                  setSelectedUser(
                    await updateAdminUserStatus(uid, {
                      status: "suspended",
                      reason: suspendReason,
                    }),
                  );
                  await loadSectionData(activeSection);
                }, "Account suspended.");
              },
            });
            return;
          }
          void runAction(async () => {
            setSelectedUser(
              await updateAdminUserStatus(uid, { status: "active", reason: suspendReason }),
            );
            await loadSectionData(activeSection);
          }, "Account restored.");
        }}
        onUpdateRole={(adminRole, adminPermissions, teacherApproved) => {
          if (!selectedUser) return;
          void runAction(async () => {
            setSelectedUser(
              await updateAdminUserRole(selectedUser.user.id, {
                adminRole,
                adminPermissions,
                teacherApproved,
              }),
            );
            await loadSectionData(activeSection);
          }, "Role and permissions updated.");
        }}
        onUpdateAiLimit={(limit) => {
          if (!selectedUser) return;
          void runAction(async () => {
            setSelectedUser(await updateAdminUserAiQuota(selectedUser.user.id, limit));
          }, "Custom daily AI limit saved.");
        }}
        onDeleteUser={(uid) =>
          setPendingConfirm({
            title: "Delete User Account?",
            body: "Deleting permanently removes this user record and revokes all sessions.",
            confirmLabel: "Delete User",
            onConfirm: async () => {
              await runAction(async () => {
                await deleteAdminUserAccount(uid);
                setSelectedUser(null);
                await loadSectionData(activeSection);
              }, "User account deleted.");
            },
          })
        }
        onRevokeSession={(sessionId) => {
          if (!selectedUser) return;
          void runAction(async () => {
            setSelectedUser(await revokeAdminUserSession(selectedUser.user.id, sessionId));
          }, "Session revoked.");
        }}
        onRevokeAllSessions={() => {
          if (!selectedUser) return;
          void runAction(async () => {
            setSelectedUser(await revokeAllAdminUserSessions(selectedUser.user.id));
          }, "All sessions revoked.");
        }}
        onToggleEnrollmentStatus={(enrollmentId, nextStatus) => {
          if (!selectedUser) return;
          void runAction(async () => {
            setSelectedUser(
              await updateAdminUserEnrollmentStatus(selectedUser.user.id, enrollmentId, {
                status: nextStatus,
              }),
            );
          }, `Enrollment updated to ${nextStatus}.`);
        }}
      />

      {cmsDraft ? (
        <Modal
          open={showCmsPreview}
          onClose={() => setShowCmsPreview(false)}
          title="CMS Draft Preview"
        >
          <div className="space-y-3 text-xs">
            <Badge tone="violet">{cmsDraft.heroEyebrow}</Badge>
            <h3 className="text-lg font-extrabold text-text-main">{cmsDraft.heroTitle}</h3>
            <p className="text-text-secondary">{cmsDraft.heroSubtitle}</p>
            {cmsDraft.noticeBannerEnabled && cmsDraft.noticeBannerText ? (
              <div className="rounded-lg border border-brand-primary/30 bg-brand-primary/10 px-3 py-2 font-medium text-brand-primary">
                Banner: {cmsDraft.noticeBannerText}
              </div>
            ) : null}
            <p className="text-[11px] text-text-secondary">
              SEO Title: {cmsDraft.seoTitle || "(default)"} · Pricing note: {cmsDraft.pricingNote}
            </p>
          </div>
        </Modal>
      ) : null}

      <Modal
        open={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        title={pendingConfirm?.title ?? "Confirm Action"}
      >
        {pendingConfirm ? (
          <div className="space-y-4 text-xs">
            <p className="text-text-secondary">{pendingConfirm.body}</p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPendingConfirm(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isBusy}
                onClick={async () => {
                  const fn = pendingConfirm.onConfirm;
                  setPendingConfirm(null);
                  await fn();
                }}
              >
                {pendingConfirm.confirmLabel}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
