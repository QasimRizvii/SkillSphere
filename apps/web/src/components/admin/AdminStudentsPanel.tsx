import { useState } from "react";
import type { AdminCertificateSummaryDto, AdminUserSummaryDto } from "@skillsphere/shared-types";
import { Award, CheckCircle2, ShieldAlert, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/FormControls";

interface AdminStudentsPanelProps {
  users: AdminUserSummaryDto[];
  certificates: AdminCertificateSummaryDto[];
  userSearch: string;
  userRoleFilter: "all" | "student" | "teacher" | "admin" | "super_admin";
  userStatusFilter: "all" | "active" | "suspended";
  busy: boolean;
  onUserSearchChange: (v: string) => void;
  onUserRoleFilterChange: (v: "all" | "student" | "teacher" | "admin" | "super_admin") => void;
  onUserStatusFilterChange: (v: "all" | "active" | "suspended") => void;
  onApplyUserFilter: () => void;
  onInspectUser: (userId: string) => void;
  onCertificateStatus: (certNumber: string, isValid: boolean, reason: string) => void;
}

export function AdminStudentsPanel({
  users,
  certificates,
  userSearch,
  userRoleFilter,
  userStatusFilter,
  busy,
  onUserSearchChange,
  onUserRoleFilterChange,
  onUserStatusFilterChange,
  onApplyUserFilter,
  onInspectUser,
  onCertificateStatus,
}: AdminStudentsPanelProps) {
  const [subTab, setSubTab] = useState<"users" | "certificates">("users");
  const [certReason, setCertReason] = useState("");
  const [certFilter, setCertFilter] = useState("");

  const visibleCerts = certificates.filter((c) => {
    const q = certFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      c.certificateNumber.toLowerCase().includes(q) ||
      c.learnerNameSnapshot.toLowerCase().includes(q) ||
      c.courseTitleSnapshot.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={subTab === "users" ? "primary" : "outline"}
          onClick={() => setSubTab("users")}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          Students &amp; Accounts ({users.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={subTab === "certificates" ? "primary" : "outline"}
          onClick={() => setSubTab("certificates")}
        >
          <Award className="h-3.5 w-3.5" aria-hidden="true" />
          Certificates ({certificates.length})
        </Button>
      </div>

      {subTab === "users" ? (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[200px] flex-1">
                <Input
                  label="Search Users"
                  value={userSearch}
                  onChange={(e) => onUserSearchChange(e.target.value)}
                  placeholder="Name or email..."
                />
              </div>
              <div className="w-40">
                <Select
                  label="Role"
                  value={userRoleFilter}
                  onChange={(e) =>
                    onUserRoleFilterChange(
                      e.target.value as "all" | "student" | "teacher" | "admin" | "super_admin",
                    )
                  }
                >
                  <option value="all">All Roles</option>
                  <option value="student">Students</option>
                  <option value="teacher">Teachers</option>
                  <option value="admin">Admins</option>
                  <option value="super_admin">Super Admins</option>
                </Select>
              </div>
              <div className="w-36">
                <Select
                  label="Status"
                  value={userStatusFilter}
                  onChange={(e) =>
                    onUserStatusFilterChange(e.target.value as "all" | "active" | "suspended")
                  }
                >
                  <option value="all">All</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </Select>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={onApplyUserFilter}>
                Apply
              </Button>
            </div>

            <div className="space-y-2">
              {users.length === 0 ? (
                <p className="py-6 text-center text-xs text-text-secondary">No accounts found.</p>
              ) : (
                users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm text-text-main">{u.fullName}</strong>
                        <Badge tone={u.status === "active" ? "teal" : "amber"}>{u.status}</Badge>
                        {u.adminRole !== "none" ? <Badge tone="violet">{u.adminRole}</Badge> : null}
                        {u.capabilities.teacher ? <Badge tone="blue">Teacher</Badge> : null}
                        {u.subscriptionTier === "pro" ? <Badge tone="teal">Pro</Badge> : null}
                        {u.mfaEnabled ? <Badge tone="blue">MFA</Badge> : null}
                      </div>
                      <p className="text-[11px] text-text-secondary">
                        {u.email} • Enrollments: {u.enrollmentsCount} ({u.completedCoursesCount}{" "}
                        completed) • Certificates: {u.certificatesCount}
                        {u.customDailyAiLimit ? ` • AI cap ${u.customDailyAiLimit}/d` : ""}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onInspectUser(u.id)}
                    >
                      Inspect &amp; Manage
                    </Button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Search Certificates"
                value={certFilter}
                onChange={(e) => setCertFilter(e.target.value)}
                placeholder="Certificate ID, learner, course..."
              />
              <Input
                label="Revocation / Restoration Reason"
                value={certReason}
                onChange={(e) => setCertReason(e.target.value)}
                placeholder="Reason logged in audit history..."
              />
            </div>

            <div className="space-y-2 text-xs">
              {visibleCerts.length === 0 ? (
                <p className="py-6 text-center text-text-secondary">No certificates found.</p>
              ) : (
                visibleCerts.map((cert) => (
                  <div
                    key={cert.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-text-main">
                          {cert.certificateNumber}
                        </span>
                        <Badge tone={cert.isValid ? "teal" : "amber"}>
                          {cert.isValid ? "Valid" : "Revoked"}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-text-secondary">
                        {cert.learnerNameSnapshot} • {cert.courseTitleSnapshot}
                      </p>
                      {cert.revocationReason ? (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300">
                          Reason: {cert.revocationReason}
                        </p>
                      ) : null}
                    </div>
                    {cert.isValid ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          onCertificateStatus(cert.certificateNumber, false, certReason)
                        }
                      >
                        <ShieldAlert className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                        Revoke
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          onCertificateStatus(cert.certificateNumber, true, certReason)
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Restore
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
