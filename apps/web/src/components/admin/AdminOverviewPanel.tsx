import type { AdminOverviewDto } from "@skillsphere/shared-types";
import {
  Activity,
  Award,
  BookOpen,
  Cpu,
  CreditCard,
  GraduationCap,
  ShieldAlert,
  Users,
} from "lucide-react";
import { AdminTrendChart } from "@/components/admin/AdminCharts";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

interface AdminOverviewPanelProps {
  overview: AdminOverviewDto;
  rangeDays: number;
  onRangeChange: (days: 7 | 30 | 90) => void;
  onJumpSection: (section: string) => void;
}

export function AdminOverviewPanel({
  overview,
  rangeDays,
  onRangeChange,
  onJumpSection,
}: AdminOverviewPanelProps) {
  const totalInr = overview.billing.succeededRevenueByCurrency.INR ?? 0;
  const totalUsd = overview.billing.succeededRevenueByCurrency.USD ?? 0;
  const monthInr = overview.billing.monthlyRevenueByCurrency?.INR ?? 0;
  const monthUsd = overview.billing.monthlyRevenueByCurrency?.USD ?? 0;

  const charts = overview.charts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-text-main">Platform Executive Overview</h2>
          <p className="text-xs text-text-secondary">
            Real-time database telemetry across users, courses, revenue, AI usage, and security.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-border-subtle bg-surface-card p-1">
          {([7, 30, 90] as const).map((d) => (
            <Button
              key={d}
              type="button"
              size="sm"
              variant={rangeDays === d ? "primary" : "ghost"}
              onClick={() => onRangeChange(d)}
            >
              {d}d
            </Button>
          ))}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="space-y-1 p-4">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>Registered Students</span>
              <Users className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-text-main">{overview.users.students}</p>
            <p className="text-[11px] text-text-secondary">
              {overview.users.total} total users · {overview.users.activeLast30Days ?? 0} active
              (30d)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1 p-4">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>Teachers &amp; Queue</span>
              <GraduationCap className="h-4 w-4 text-teal-600" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-text-main">{overview.users.teachers}</p>
            <p className="text-[11px] text-text-secondary">
              {overview.users.pendingTeacherApps} pending application(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1 p-4">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>Published Courses</span>
              <BookOpen className="h-4 w-4 text-brand-secondary" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-text-main">{overview.courses.published}</p>
            <p className="text-[11px] text-text-secondary">
              {overview.courses.pendingReview} pending review · {overview.courses.draft} draft
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1 p-4">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>Revenue (Total / 30d)</span>
              <CreditCard className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            </div>
            <p className="text-xl font-extrabold text-text-main">
              ₹{totalInr.toLocaleString()} {totalUsd > 0 ? `· $${totalUsd.toLocaleString()}` : ""}
            </p>
            <p className="text-[11px] text-text-secondary">
              30d: ₹{monthInr.toLocaleString()} {monthUsd > 0 ? `/ $${monthUsd}` : ""} ·{" "}
              {overview.billing.proSubscriptions} Pro subs
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1 p-4">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>Enrollments &amp; Certificates</span>
              <Award className="h-4 w-4 text-teal-600" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-text-main">
              {overview.learning.totalEnrollments}
            </p>
            <p className="text-[11px] text-text-secondary">
              Avg {overview.learning.averageCompletionPercent}% progress ·{" "}
              {overview.learning.validCertificates} valid certs
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1 p-4">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>AI Requests &amp; Est. Cost</span>
              <Cpu className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-text-main">{overview.ai.totalEvents}</p>
            <p className="text-[11px] text-text-secondary">
              {overview.ai.eventsToday ?? 0} today · ${overview.ai.estimatedCostUsd.toFixed(4)} est.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1 p-4">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>Security Posture (24h)</span>
              <ShieldAlert className="h-4 w-4 text-amber-500" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-text-main">
              {overview.security.failedLogins24h}
            </p>
            <p className="text-[11px] text-text-secondary">
              failed logins · {overview.security.unauthorizedAttempts24h} blocked probes
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1 p-4">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>Support &amp; Leads</span>
              <Activity className="h-4 w-4 text-brand-secondary" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-text-main">
              {overview.support.openContactSubmissions + overview.support.newInstitutionalInquiries}
            </p>
            <p className="text-[11px] text-text-secondary">
              {overview.support.openContactSubmissions} tickets ·{" "}
              {overview.support.newInstitutionalInquiries} enterprise leads
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Interactive SVG Charts */}
      {charts ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <AdminTrendChart
            title={`New User Registrations (${charts.rangeDays}d)`}
            subtitle="Daily verified signups"
            color="#7c3aed"
            points={charts.registrationsByDay.map((d) => ({ label: d.date, value: d.count }))}
          />
          <AdminTrendChart
            title={`Course Enrollments (${charts.rangeDays}d)`}
            subtitle="Daily student enrollments"
            color="#14b8a6"
            points={charts.enrollmentsByDay.map((d) => ({ label: d.date, value: d.count }))}
          />
          <AdminTrendChart
            title={`Gross INR Revenue Trend (${charts.rangeDays}d)`}
            subtitle="Captured checkout transactions"
            color="#2563eb"
            valuePrefix="₹"
            points={charts.revenueByDay.map((d) => ({ label: d.date, value: d.amountInr }))}
          />
          <AdminTrendChart
            title={`AI Assistant Activity (${charts.rangeDays}d)`}
            subtitle="Daily Tutor, Roadmap & Explainer events"
            color="#f59e0b"
            points={charts.aiEventsByDay.map((d) => ({ label: d.date, value: d.count }))}
          />
        </div>
      ) : null}

      {/* Live Activity Feeds */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-text-main">Recent Account Signups</h3>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onJumpSection("students")}
              >
                Manage Users
              </Button>
            </div>
            {(overview.activity?.recentRegistrations.length ?? 0) === 0 ? (
              <p className="text-xs text-text-secondary">No recent registrations.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {overview.activity?.recentRegistrations.map((u) => (
                  <li
                    key={u.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-bg px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-text-main">{u.fullName}</p>
                      <p className="truncate text-[11px] text-text-secondary">{u.email}</p>
                    </div>
                    <Badge tone="blue">{u.roleLabel}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-text-main">Recent Enrollments</h3>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onJumpSection("courses")}
              >
                View Courses
              </Button>
            </div>
            {(overview.activity?.recentEnrollments.length ?? 0) === 0 ? (
              <p className="text-xs text-text-secondary">No recent enrollments.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {overview.activity?.recentEnrollments.map((e) => (
                  <li
                    key={e.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-bg px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-text-main">{e.courseTitle}</p>
                      <p className="truncate text-[11px] text-text-secondary">
                        {e.userName} ({e.userEmail})
                      </p>
                    </div>
                    <Badge tone={e.status === "completed" ? "teal" : "neutral"}>{e.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
