import { useCallback, useEffect, useState } from "react";
import {
  isOwnerAdminRole,
  type AdminRole,
  type ContactSubmissionDto,
  type ContactSubmissionStatus,
  type CourseStatus,
  type CourseSummaryDto,
  type InstitutionalInquiryDto,
  type OwnerAuditLogDto,
  type OwnerCertificateSummaryDto,
  type OwnerOverviewDto,
  type OwnerUserDetailDto,
  type OwnerUserSummaryDto,
  type PlatformCmsContentDto,
  type PlatformCmsStateDto,
  type PlatformSettingsDto,
  type TeacherApplicationDto,
} from "@skillsphere/shared-types";
import {
  Activity,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  Inbox,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import { downloadCertificatePdf } from "@/services/learningService";
import {
  archiveOwnerCourse,
  deleteOwnerCourse,
  getOwnerCmsState,
  getOwnerOverview,
  getOwnerSettings,
  getOwnerUserDetail,
  listOwnerAuditLogs,
  listOwnerCertificates,
  listOwnerContactSubmissions,
  listOwnerCourses,
  listOwnerInstitutionalInquiries,
  listOwnerUsers,
  publishOwnerCms,
  publishOwnerCourse,
  unpublishOwnerCourse,
  updateOwnerCertificateStatus,
  updateOwnerCmsDraft,
  updateOwnerContactSubmission,
  updateOwnerInstitutionalInquiry,
  updateOwnerSettings,
  updateOwnerUserRole,
  updateOwnerUserStatus,
} from "@/services/ownerService";
import {
  listAdminTeacherApplications,
  reviewAdminTeacherApplication,
} from "@/services/teacherService";
import { useAuthStore } from "@/store/authStore";
import { usePlatformStore } from "@/store/platformStore";
import { formatCoursePrice } from "@/utils/courseFormat";

type OwnerTab =
  | "overview"
  | "courses"
  | "users"
  | "teachers"
  | "certificates"
  | "cms"
  | "settings"
  | "inbox"
  | "audit";

export function OwnerControlCenterPage() {
  const currentUser = useAuthStore((s) => s.user);
  const isOwner = isOwnerAdminRole(currentUser?.adminRole);
  const refreshPlatformConfig = usePlatformStore((s) => s.refreshPlatformConfig);

  const [tab, setTab] = useState<OwnerTab>("overview");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [overview, setOverview] = useState<OwnerOverviewDto | null>(null);

  // Courses tab
  const [courseFilter, setCourseFilter] = useState<"all" | CourseStatus>("all");
  const [courseSearch, setCourseSearch] = useState("");
  const [courses, setCourses] = useState<CourseSummaryDto[]>([]);

  // Users tab
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [users, setUsers] = useState<OwnerUserSummaryDto[]>([]);
  const [selectedUser, setSelectedUser] = useState<OwnerUserDetailDto | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [roleDraft, setRoleDraft] = useState<"none" | "admin" | "owner">("none");
  const [teacherApprovedDraft, setTeacherApprovedDraft] = useState(false);

  // Teachers tab
  const [teacherApps, setTeacherApps] = useState<TeacherApplicationDto[]>([]);
  const [teacherNotes, setTeacherNotes] = useState("");

  // Certificates tab
  const [certQuery, setCertQuery] = useState("");
  const [certificates, setCertificates] = useState<OwnerCertificateSummaryDto[]>([]);
  const [certActionTarget, setCertActionTarget] = useState<OwnerCertificateSummaryDto | null>(null);
  const [certReason, setCertReason] = useState("");

  // CMS tab
  const [cmsState, setCmsState] = useState<PlatformCmsStateDto | null>(null);
  const [cmsDraft, setCmsDraft] = useState<PlatformCmsContentDto | null>(null);
  const [cmsPreviewOpen, setCmsPreviewOpen] = useState(false);

  // Settings tab
  const [settings, setSettings] = useState<PlatformSettingsDto | null>(null);

  // Inbox tab
  const [contacts, setContacts] = useState<ContactSubmissionDto[]>([]);
  const [inquiries, setInquiries] = useState<InstitutionalInquiryDto[]>([]);
  const [ticketNotes, setTicketNotes] = useState<Record<string, string>>({});

  // Audit logs tab
  const [auditActionFilter, setAuditActionFilter] = useState("");
  const [auditLogs, setAuditLogs] = useState<OwnerAuditLogDto[]>([]);

  const loadTab = useCallback(
    async (targetTab: OwnerTab) => {
      setError(null);
      try {
        if (targetTab === "overview") {
          setOverview(await getOwnerOverview());
        } else if (targetTab === "courses") {
          const res = await listOwnerCourses({
            status: courseFilter,
            q: courseSearch.trim(),
            page: 1,
            limit: 40,
          });
          setCourses(res.items);
        } else if (targetTab === "users") {
          const res = await listOwnerUsers({
            q: userSearch.trim(),
            role: userRoleFilter,
            page: 1,
            limit: 30,
          });
          setUsers(res.items);
        } else if (targetTab === "teachers") {
          const res = await listAdminTeacherApplications({
            status: "submitted",
            page: 1,
            limit: 30,
          });
          setTeacherApps(res.items);
        } else if (targetTab === "certificates") {
          setCertificates(await listOwnerCertificates(certQuery.trim()));
        } else if (targetTab === "cms") {
          const state = await getOwnerCmsState();
          setCmsState(state);
          setCmsDraft(state.draft);
        } else if (targetTab === "settings" && isOwner) {
          setSettings(await getOwnerSettings());
        } else if (targetTab === "inbox") {
          const [subs, leads] = await Promise.all([
            listOwnerContactSubmissions(),
            listOwnerInstitutionalInquiries(),
          ]);
          setContacts(subs);
          setInquiries(leads);
        } else if (targetTab === "audit" && isOwner) {
          const res = await listOwnerAuditLogs({
            action: auditActionFilter.trim(),
            page: 1,
            limit: 50,
          });
          setAuditLogs(res.items);
        }
      } catch (err) {
        setError(
          err instanceof ApiClientError ? err.message : "Failed to load Owner Control Center data.",
        );
      }
    },
    [auditActionFilter, certQuery, courseFilter, courseSearch, isOwner, userRoleFilter, userSearch],
  );

  useEffect(() => {
    void loadTab(tab);
  }, [loadTab, tab]);

  const runAction = async (fn: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(successMessage);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  };

  const inspectUser = async (userId: string) => {
    setBusy(true);
    setError(null);
    try {
      const detail = await getOwnerUserDetail(userId);
      setSelectedUser(detail);
      setRoleDraft(detail.user.adminRole === "super_admin" ? "owner" : detail.user.adminRole);
      setTeacherApprovedDraft(detail.user.capabilities.teacher);
      setSuspendReason("");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Unable to load user profile.");
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{ id: OwnerTab; label: string; ownerOnly?: boolean }> = [
    { id: "overview", label: "Overview" },
    { id: "courses", label: "Courses" },
    { id: "users", label: "Users & Progress" },
    { id: "teachers", label: "Teacher Approvals" },
    { id: "certificates", label: "Certificates" },
    { id: "cms", label: "Website CMS" },
    { id: "settings", label: "Platform Settings", ownerOnly: true },
    { id: "inbox", label: "Inbox & Leads" },
    { id: "audit", label: "Audit Logs", ownerOnly: true },
  ];

  return (
    <div className="bg-surface-bg py-10 sm:py-12">
      <PageMeta
        title="Owner Control Center"
        description="Unified platform analytics, course studio, user governance, CMS publishing, and security audit console."
      />
      <Container>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            as="h1"
            eyebrow={isOwner ? "Platform Owner Governance" : "Administrator Console"}
            eyebrowTone="blue"
            title="SkillSphere Control Center"
            description="Manage courses, track live student progress, govern users and certificates, publish CMS updates, and inspect audit trails."
          />
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/owner/courses/new" variant="primary" size="sm">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Course Directly
            </LinkButton>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadTab(tab)}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-2 border-b border-border-subtle pb-3">
          {tabs
            .filter((item) => !item.ownerOnly || isOwner)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setNotice(null);
                  setError(null);
                  setTab(item.id);
                }}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? "bg-brand-primary text-white"
                    : "bg-surface-card text-text-secondary hover:text-text-main"
                }`}
              >
                {item.label}
              </button>
            ))}
        </div>

        {notice ? (
          <div
            role="status"
            className="mb-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800"
          >
            {notice}
          </div>
        ) : null}
        {error ? (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        ) : null}

        {tab === "overview" && overview ? (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-text-secondary">
                    <span>Accounts</span>
                    <Users className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold text-text-main">{overview.users.total}</p>
                  <p className="text-xs text-text-secondary">
                    {overview.users.students} students • {overview.users.teachers} teachers •{" "}
                    {overview.users.suspended} suspended
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-text-secondary">
                    <span>Courses</span>
                    <BookOpen className="h-4 w-4 text-brand-secondary" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold text-text-main">
                    {overview.courses.published}
                  </p>
                  <p className="text-xs text-text-secondary">
                    Published ({overview.courses.draft} draft • {overview.courses.pendingReview}{" "}
                    pending • {overview.courses.archived} archived)
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-text-secondary">
                    <span>Learning &amp; Certificates</span>
                    <Award className="h-4 w-4 text-teal-600" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold text-text-main">
                    {overview.learning.averageCompletionPercent}% avg
                  </p>
                  <p className="text-xs text-text-secondary">
                    {overview.learning.totalEnrollments} enrollments •{" "}
                    {overview.learning.validCertificates} valid certs (
                    {overview.learning.revokedCertificates} revoked)
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-text-secondary">
                    <span>Billing &amp; AI Usage</span>
                    <Activity className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold text-text-main">
                    {overview.billing.proSubscriptions} Pro
                  </p>
                  <p className="text-xs text-text-secondary">
                    INR {overview.billing.succeededRevenueByCurrency.INR ?? 0} / USD{" "}
                    {overview.billing.succeededRevenueByCurrency.USD ?? 0} paid •{" "}
                    {overview.ai.totalEvents} AI calls
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardContent className="space-y-2">
                  <h2 className="text-sm font-bold text-text-main">Action Queues</h2>
                  <p className="text-xs text-text-secondary">
                    Teacher applications awaiting review:{" "}
                    <strong className="text-text-main">{overview.users.pendingTeacherApps}</strong>
                  </p>
                  <p className="text-xs text-text-secondary">
                    Courses pending review:{" "}
                    <strong className="text-text-main">{overview.courses.pendingReview}</strong>
                  </p>
                  <p className="text-xs text-text-secondary">
                    Open contact tickets:{" "}
                    <strong className="text-text-main">
                      {overview.support.openContactSubmissions}
                    </strong>
                  </p>
                  <p className="text-xs text-text-secondary">
                    New institutional inquiries:{" "}
                    <strong className="text-text-main">
                      {overview.support.newInstitutionalInquiries}
                    </strong>
                  </p>
                </CardContent>
              </Card>

              <Card className="md:col-span-2">
                <CardContent className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-text-main">Security Pulse (24h)</h2>
                    <Badge tone={overview.security.unauthorizedAttempts24h > 0 ? "amber" : "teal"}>
                      {overview.security.failedLogins24h} failed logins •{" "}
                      {overview.security.unauthorizedAttempts24h} denied access
                    </Badge>
                  </div>
                  <div className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
                    {overview.security.recentAuditLogs.length === 0 ? (
                      <p className="text-text-secondary">
                        No recent security audit events recorded.
                      </p>
                    ) : (
                      overview.security.recentAuditLogs.slice(0, 8).map((log) => (
                        <div
                          key={log.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-bg px-3 py-1.5"
                        >
                          <span className="font-mono font-semibold text-text-main">
                            {log.action}
                          </span>
                          <span className="text-text-secondary">
                            {log.actorEmail ?? log.actorId ?? "system"} •{" "}
                            {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : null}

        {tab === "courses" ? (
          <Card>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap gap-3">
                  <Input
                    label="Search courses"
                    placeholder="Title or slug..."
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                  />
                  <Select
                    label="Status"
                    value={courseFilter}
                    onChange={(e) => setCourseFilter(e.target.value as "all" | CourseStatus)}
                  >
                    <option value="all">All Statuses</option>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="pending_review">Pending Review</option>
                    <option value="rejected">Rejected</option>
                    <option value="archived">Archived</option>
                  </Select>
                </div>
                <LinkButton to="/owner/courses/new" variant="primary" size="sm">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  New Owner Course
                </LinkButton>
              </div>

              <div className="space-y-2">
                {courses.length === 0 ? (
                  <p className="py-6 text-center text-sm text-text-secondary">
                    No courses match the current filter.
                  </p>
                ) : (
                  courses.map((course) => (
                    <div
                      key={course.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-text-main">{course.title}</span>
                          <Badge tone={course.status === "published" ? "teal" : "neutral"}>
                            {course.status}
                          </Badge>
                          <span className="text-xs text-text-secondary">
                            {formatCoursePrice(course)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-text-secondary">
                          {course.totalLessons} lessons • {course.enrollmentCount} enrollments •
                          /courses/
                          {course.slug}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <LinkButton
                          to={`/owner/courses/${course.id}/edit`}
                          variant="outline"
                          size="sm"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit / Media
                        </LinkButton>
                        {course.status !== "published" ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={busy}
                            onClick={() =>
                              void runAction(async () => {
                                await publishOwnerCourse(course.id);
                                await loadTab("courses");
                              }, `Published "${course.title}" immediately.`)
                            }
                          >
                            Publish Now
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() =>
                              void runAction(async () => {
                                await unpublishOwnerCourse(course.id);
                                await loadTab("courses");
                              }, `Moved "${course.title}" back to draft.`)
                            }
                          >
                            Unpublish
                          </Button>
                        )}
                        {course.status !== "archived" ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() =>
                              void runAction(async () => {
                                await archiveOwnerCourse(course.id);
                                await loadTab("courses");
                              }, `Archived "${course.title}".`)
                            }
                          >
                            Archive
                          </Button>
                        ) : null}
                        {isOwner && course.enrollmentCount === 0 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            aria-label={`Delete ${course.title}`}
                            onClick={() =>
                              void runAction(async () => {
                                await deleteOwnerCourse(course.id);
                                await loadTab("courses");
                              }, `Deleted "${course.title}" permanently.`)
                            }
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {tab === "users" ? (
          <Card>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Search user name or email"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
                <Select
                  label="Role filter"
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                >
                  <option value="all">All Accounts</option>
                  <option value="student">Students Only</option>
                  <option value="teacher">Approved Teachers</option>
                  <option value="admin">Admins</option>
                  <option value="owner">Owners</option>
                </Select>
              </div>

              <div className="space-y-2">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3.5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-text-main">{u.fullName}</span>
                        <Badge tone={u.status === "active" ? "teal" : "amber"}>{u.status}</Badge>
                        {u.adminRole !== "none" ? (
                          <Badge tone="blue">{u.adminRole.toUpperCase()}</Badge>
                        ) : null}
                        {u.capabilities.teacher ? <Badge tone="violet">Teacher</Badge> : null}
                      </div>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        {u.email} • {u.enrollmentsCount} enrollments ({u.completedCoursesCount}{" "}
                        completed) • {u.certificatesCount} certificates
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void inspectUser(u.id)}
                    >
                      Inspect &amp; Govern
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {tab === "teachers" ? (
          <Card>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-text-main">
                  Submitted Teacher Applications ({teacherApps.length})
                </p>
                <LinkButton to="/admin/teacher-applications" variant="outline" size="sm">
                  Open Full Verification Queue
                </LinkButton>
              </div>
              <Input
                label="Decision Notes (required for Request Changes / Reject)"
                value={teacherNotes}
                onChange={(e) => setTeacherNotes(e.target.value)}
                placeholder="Verification review feedback..."
              />
              {teacherApps.length === 0 ? (
                <p className="py-4 text-center text-sm text-text-secondary">
                  No submitted teacher applications waiting in the queue.
                </p>
              ) : (
                <div className="space-y-3">
                  {teacherApps.map((app) => (
                    <div
                      key={app.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-text-main">
                          {app.applicantName ?? app.applicantEmail ?? app.userId}
                        </p>
                        <p className="text-xs text-text-secondary">
                          {app.headline} • {app.expertiseAreas.join(", ")} • {app.documents.length}{" "}
                          docs
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runAction(async () => {
                              await reviewAdminTeacherApplication(app.id, {
                                action: "approve",
                                notes: teacherNotes || "Approved via Owner Control Center",
                              });
                              await loadTab("teachers");
                            }, "Teacher application approved.")
                          }
                        >
                          Approve
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy || !teacherNotes.trim()}
                          onClick={() =>
                            void runAction(async () => {
                              await reviewAdminTeacherApplication(app.id, {
                                action: "request_changes",
                                notes: teacherNotes,
                              });
                              await loadTab("teachers");
                            }, "Requested changes from applicant.")
                          }
                        >
                          Request Changes
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}

        {tab === "certificates" ? (
          <Card>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <Input
                  label="Search certificate number, learner, or course"
                  value={certQuery}
                  onChange={(e) => setCertQuery(e.target.value)}
                  placeholder="SS-2026-..."
                />
              </div>

              <div className="space-y-2">
                {certificates.length === 0 ? (
                  <p className="py-6 text-center text-sm text-text-secondary">
                    No certificates found.
                  </p>
                ) : (
                  certificates.map((cert) => (
                    <div
                      key={cert.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3.5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-text-main">
                            {cert.certificateNumber}
                          </span>
                          <Badge tone={cert.isValid ? "teal" : "amber"}>
                            {cert.isValid ? "Valid" : "Revoked"}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-text-secondary">
                          {cert.learnerNameSnapshot} • {cert.courseTitleSnapshot} • Issued{" "}
                          {new Date(cert.issuedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void downloadCertificatePdf(cert.certificateNumber)}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          PDF
                        </Button>
                        <LinkButton
                          to={`/certificates/${cert.certificateNumber}`}
                          variant="ghost"
                          size="sm"
                        >
                          Verify
                        </LinkButton>
                        {isOwner ? (
                          <Button
                            type="button"
                            variant={cert.isValid ? "outline" : "primary"}
                            size="sm"
                            onClick={() => {
                              setCertActionTarget(cert);
                              setCertReason("");
                            }}
                          >
                            {cert.isValid ? "Revoke" : "Restore"}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {tab === "cms" && cmsDraft ? (
          <Card>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-text-main">Website Content (CMS)</h2>
                  <p className="text-xs text-text-secondary">
                    Edit draft homepage copy, announcement banner, pricing notes, and FAQs. Preview
                    before publishing live.
                    {cmsState?.publishedAt
                      ? ` Last published: ${new Date(cmsState.publishedAt).toLocaleString()}`
                      : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCmsPreviewOpen(true)}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Preview Draft
                </Button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Hero Eyebrow"
                  value={cmsDraft.heroEyebrow}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, heroEyebrow: e.target.value })}
                />
                <Input
                  label="Hero Title"
                  value={cmsDraft.heroTitle}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, heroTitle: e.target.value })}
                />
              </div>
              <Textarea
                label="Hero Subtitle"
                rows={3}
                value={cmsDraft.heroSubtitle}
                onChange={(e) => setCmsDraft({ ...cmsDraft, heroSubtitle: e.target.value })}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Primary CTA Label"
                  value={cmsDraft.heroPrimaryCtaLabel}
                  onChange={(e) =>
                    setCmsDraft({ ...cmsDraft, heroPrimaryCtaLabel: e.target.value })
                  }
                />
                <Input
                  label="Secondary CTA Label"
                  value={cmsDraft.heroSecondaryCtaLabel}
                  onChange={(e) =>
                    setCmsDraft({ ...cmsDraft, heroSecondaryCtaLabel: e.target.value })
                  }
                />
              </div>
              <div className="rounded-xl border border-border-subtle bg-surface-bg p-3 space-y-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-text-main">
                  <input
                    type="checkbox"
                    checked={cmsDraft.noticeBannerEnabled}
                    onChange={(e) =>
                      setCmsDraft({ ...cmsDraft, noticeBannerEnabled: e.target.checked })
                    }
                  />
                  Show top announcement banner across public site
                </label>
                <Input
                  label="Announcement Banner Text"
                  value={cmsDraft.noticeBannerText}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, noticeBannerText: e.target.value })}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Pricing Page Note"
                  value={cmsDraft.pricingNote}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, pricingNote: e.target.value })}
                />
                <Input
                  label="Footer Description"
                  value={cmsDraft.footerTagline}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, footerTagline: e.target.value })}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      const updated = await updateOwnerCmsDraft(cmsDraft);
                      setCmsState(updated);
                    }, "CMS draft saved safely.")
                  }
                >
                  Save Draft
                </Button>
                {isOwner ? (
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await updateOwnerCmsDraft(cmsDraft);
                        const published = await publishOwnerCms();
                        setCmsState(published);
                        await refreshPlatformConfig();
                      }, "CMS content published live across SkillSphere.")
                    }
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Publish Live
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {tab === "settings" && settings && isOwner ? (
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                <h2 className="text-base font-bold text-text-main">
                  Platform Controls &amp; Feature Gates
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Platform Name"
                  value={settings.siteName}
                  onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                />
                <Input
                  label="Brand Tagline"
                  value={settings.tagline}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                />
                <Input
                  label="Support Email"
                  type="email"
                  value={settings.supportEmail}
                  onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Free Tier Daily AI Request Limit"
                  type="number"
                  min={1}
                  value={settings.freeDailyAiLimit}
                  onChange={(e) =>
                    setSettings({ ...settings, freeDailyAiLimit: Number(e.target.value) || 10 })
                  }
                />
                <Input
                  label="Pro Tier Daily AI Request Limit"
                  type="number"
                  min={1}
                  value={settings.proDailyAiLimit}
                  onChange={(e) =>
                    setSettings({ ...settings, proDailyAiLimit: Number(e.target.value) || 60 })
                  }
                />
              </div>
              <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4 text-xs">
                <label className="flex items-center gap-2 font-semibold text-text-main">
                  <input
                    type="checkbox"
                    checked={settings.allowRegistration}
                    onChange={(e) =>
                      setSettings({ ...settings, allowRegistration: e.target.checked })
                    }
                  />
                  Allow new student &amp; educator account registrations
                </label>
                <label className="flex items-center gap-2 font-semibold text-text-main">
                  <input
                    type="checkbox"
                    checked={settings.allowTeacherApplications}
                    onChange={(e) =>
                      setSettings({ ...settings, allowTeacherApplications: e.target.checked })
                    }
                  />
                  Accept new teacher verification applications
                </label>
                <label className="flex items-center gap-2 font-semibold text-red-700">
                  <input
                    type="checkbox"
                    checked={settings.maintenanceMode}
                    onChange={(e) =>
                      setSettings({ ...settings, maintenanceMode: e.target.checked })
                    }
                  />
                  Enable Platform Maintenance Mode (blocks non-admin learners &amp; public API
                  writes)
                </label>
                <Input
                  label="Maintenance Message"
                  value={settings.maintenanceMessage}
                  onChange={(e) => setSettings({ ...settings, maintenanceMessage: e.target.value })}
                />
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="primary"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      const updated = await updateOwnerSettings({
                        siteName: settings.siteName,
                        tagline: settings.tagline,
                        supportEmail: settings.supportEmail,
                        maintenanceMode: settings.maintenanceMode,
                        maintenanceMessage: settings.maintenanceMessage,
                        allowRegistration: settings.allowRegistration,
                        allowTeacherApplications: settings.allowTeacherApplications,
                        freeDailyAiLimit: settings.freeDailyAiLimit,
                        proDailyAiLimit: settings.proDailyAiLimit,
                      });
                      setSettings(updated);
                      await refreshPlatformConfig();
                    }, "Platform settings saved and enforced.")
                  }
                >
                  Save Platform Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {tab === "inbox" ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <Inbox className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  <h2 className="text-base font-bold text-text-main">
                    Contact Support Inbox ({contacts.length})
                  </h2>
                </div>
                {contacts.length === 0 ? (
                  <p className="text-sm text-text-secondary">No contact submissions yet.</p>
                ) : (
                  contacts.map((item) => (
                    <div
                      key={item.id}
                      className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-text-main">
                          {item.fullName} ({item.email})
                        </span>
                        <Badge tone={item.status === "resolved" ? "teal" : "amber"}>
                          {item.status}
                        </Badge>
                      </div>
                      <p className="text-text-secondary">{item.message}</p>
                      <Input
                        label="Resolution notes"
                        value={ticketNotes[item.id] ?? item.resolutionNotes}
                        onChange={(e) =>
                          setTicketNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                      />
                      <div className="flex gap-2">
                        {(["open", "in_progress", "resolved"] as ContactSubmissionStatus[]).map(
                          (nextStatus) => (
                            <Button
                              key={nextStatus}
                              type="button"
                              size="sm"
                              variant={item.status === nextStatus ? "primary" : "outline"}
                              disabled={busy}
                              onClick={() =>
                                void runAction(async () => {
                                  await updateOwnerContactSubmission(item.id, {
                                    status: nextStatus,
                                    resolutionNotes:
                                      ticketNotes[item.id] ?? item.resolutionNotes ?? "",
                                  });
                                  await loadTab("inbox");
                                }, `Marked ticket as ${nextStatus}.`)
                              }
                            >
                              {nextStatus.replace("_", " ")}
                            </Button>
                          ),
                        )}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-brand-secondary" aria-hidden="true" />
                  <h2 className="text-base font-bold text-text-main">
                    Institutional Leads ({inquiries.length})
                  </h2>
                </div>
                {inquiries.length === 0 ? (
                  <p className="text-sm text-text-secondary">
                    No institutional seat inquiries yet.
                  </p>
                ) : (
                  inquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-text-main">
                          {inq.organizationName} ({inq.seatCount} seats)
                        </span>
                        <Badge tone={inq.status === "closed" ? "neutral" : "blue"}>
                          {inq.status}
                        </Badge>
                      </div>
                      <p className="text-text-secondary">
                        {inq.contactName} • {inq.contactEmail}
                      </p>
                      {inq.notes ? <p className="text-text-secondary">{inq.notes}</p> : null}
                      <div className="flex gap-2">
                        {(["new", "contacted", "closed"] as const).map((nextStatus) => (
                          <Button
                            key={nextStatus}
                            type="button"
                            size="sm"
                            variant={inq.status === nextStatus ? "primary" : "outline"}
                            disabled={busy}
                            onClick={() =>
                              void runAction(async () => {
                                await updateOwnerInstitutionalInquiry(inq.id, {
                                  status: nextStatus,
                                });
                                await loadTab("inbox");
                              }, `Updated lead status to ${nextStatus}.`)
                            }
                          >
                            {nextStatus}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        ) : null}

        {tab === "audit" && isOwner ? (
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-end justify-between gap-3">
                <Input
                  label="Filter by action"
                  placeholder="owner.login, user.suspended, certificate..."
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                {auditLogs.length === 0 ? (
                  <p className="py-6 text-center text-sm text-text-secondary">
                    No matching audit log events.
                  </p>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-text-main">{log.action}</span>
                        <Badge
                          tone={
                            log.status === "success"
                              ? "teal"
                              : log.status === "denied"
                                ? "amber"
                                : "neutral"
                          }
                        >
                          {log.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-text-secondary">
                        Actor: {log.actorEmail ?? log.actorId ?? "anonymous"} (
                        {log.actorRole ?? "n/a"}) • Target: {log.targetType}:{log.targetId} • IP:{" "}
                        {log.ipAddress ?? "unknown"} • {new Date(log.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        ) : null}
      </Container>

      {/* User Governance Modal */}
      <Modal
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={selectedUser ? `${selectedUser.user.fullName} — Account & Progress` : "User"}
      >
        {selectedUser ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-border-subtle bg-surface-bg p-3 space-y-1">
              <p className="font-bold text-text-main">{selectedUser.user.email}</p>
              <p className="text-text-secondary">
                Status: <strong>{selectedUser.user.status}</strong> • Role:{" "}
                <strong>{selectedUser.user.adminRole}</strong> • MFA:{" "}
                <strong>{selectedUser.user.mfaEnabled ? "Enabled" : "Off"}</strong>
              </p>
            </div>

            <div>
              <h3 className="font-bold text-text-main">
                Course Progress ({selectedUser.enrollments.length})
              </h3>
              {selectedUser.enrollments.length === 0 ? (
                <p className="mt-1 text-text-secondary">No enrollments recorded.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {selectedUser.enrollments.map((enr) => (
                    <li
                      key={enr.id}
                      className="flex items-center justify-between rounded-lg border border-border-subtle p-2"
                    >
                      <span>{enr.courseTitle}</span>
                      <Badge tone={enr.status === "completed" ? "teal" : "blue"}>
                        {enr.progressPercent}% ({enr.completedLessonsCount}/
                        {enr.totalLessonsSnapshot})
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {isOwner ? (
              <div className="space-y-3 border-t border-border-subtle pt-3">
                <h3 className="font-bold text-text-main">Owner Governance Controls</h3>
                <Input
                  label="Reason / Governance Note"
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="Optional reason logged into audit trail..."
                />
                <div className="flex flex-wrap gap-2">
                  {selectedUser.user.status === "active" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy || selectedUser.user.id === currentUser?.id}
                      onClick={() =>
                        void runAction(async () => {
                          const updated = await updateOwnerUserStatus(selectedUser.user.id, {
                            status: "suspended",
                            reason: suspendReason || "Suspended by Platform Owner",
                          });
                          setSelectedUser(updated);
                          await loadTab("users");
                        }, "Account suspended and active sessions revoked immediately.")
                      }
                    >
                      <ShieldAlert className="h-3.5 w-3.5 text-red-600" />
                      Suspend Account
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          const updated = await updateOwnerUserStatus(selectedUser.user.id, {
                            status: "active",
                            reason: suspendReason || "Restored by Platform Owner",
                          });
                          setSelectedUser(updated);
                          await loadTab("users");
                        }, "Account restored.")
                      }
                    >
                      Restore Account
                    </Button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 items-end pt-2">
                  <Select
                    label="Platform Role"
                    value={roleDraft}
                    onChange={(e) => setRoleDraft(e.target.value as "none" | "admin" | "owner")}
                  >
                    <option value="none">Standard User (None)</option>
                    <option value="admin">Admin</option>
                    <option value="owner">Platform Owner</option>
                  </Select>
                  <label className="flex items-center gap-2 pb-2 font-medium text-text-main">
                    <input
                      type="checkbox"
                      checked={teacherApprovedDraft}
                      onChange={(e) => setTeacherApprovedDraft(e.target.checked)}
                    />
                    Approved Teacher Capability
                  </label>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        const updated = await updateOwnerUserRole(selectedUser.user.id, {
                          adminRole: roleDraft as Exclude<AdminRole, "super_admin">,
                          teacherApproved: teacherApprovedDraft,
                        });
                        setSelectedUser(updated);
                        await loadTab("users");
                      }, "User role and capabilities updated.")
                    }
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Update Role
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      {/* Certificate Revocation / Restoration Modal */}
      <Modal
        open={Boolean(certActionTarget)}
        onClose={() => setCertActionTarget(null)}
        title={
          certActionTarget
            ? `${certActionTarget.isValid ? "Revoke" : "Restore"} Certificate ${certActionTarget.certificateNumber}`
            : "Certificate"
        }
      >
        {certActionTarget ? (
          <div className="space-y-4">
            <p className="text-xs text-text-secondary">
              Learner: <strong>{certActionTarget.learnerNameSnapshot}</strong> • Course:{" "}
              <strong>{certActionTarget.courseTitleSnapshot}</strong>
            </p>
            <Input
              label="Reason (logged in audit trail)"
              value={certReason}
              onChange={(e) => setCertReason(e.target.value)}
              placeholder="e.g., Refund processed / Integrity verification..."
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setCertActionTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    async () => {
                      await updateOwnerCertificateStatus(certActionTarget.certificateNumber, {
                        isValid: !certActionTarget.isValid,
                        reason: certReason,
                      });
                      setCertActionTarget(null);
                      await loadTab("certificates");
                    },
                    `Certificate ${certActionTarget.isValid ? "revoked" : "restored"}.`,
                  )
                }
              >
                Confirm
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* CMS Live Preview Modal */}
      <Modal
        open={cmsPreviewOpen}
        onClose={() => setCmsPreviewOpen(false)}
        title="Draft Homepage Hero Preview"
      >
        {cmsDraft ? (
          <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-bg p-5">
            {cmsDraft.noticeBannerEnabled && cmsDraft.noticeBannerText ? (
              <div className="rounded-lg border border-brand-primary/20 bg-brand-primary/10 px-3 py-2 text-xs font-medium text-brand-primary">
                {cmsDraft.noticeBannerText}
              </div>
            ) : null}
            <Badge tone="blue">{cmsDraft.heroEyebrow}</Badge>
            <h3 className="text-xl font-extrabold text-text-main">{cmsDraft.heroTitle}</h3>
            <p className="text-sm text-text-secondary">{cmsDraft.heroSubtitle}</p>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-white">
                {cmsDraft.heroPrimaryCtaLabel}
              </span>
              <span className="rounded-lg border border-border-subtle bg-surface-card px-4 py-2 text-xs font-semibold text-text-main">
                {cmsDraft.heroSecondaryCtaLabel}
              </span>
            </div>
            <p className="border-t border-border-subtle pt-3 text-xs text-text-secondary">
              Footer note preview: {cmsDraft.footerTagline}
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
