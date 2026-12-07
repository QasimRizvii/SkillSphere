import { useEffect, useState } from "react";
import {
  ALL_ADMIN_PERMISSIONS,
  hasAdminPermission,
  type AdminPermission,
  type AdminRole,
  type AdminUserDetailDto,
  type PublicUserDto,
} from "@skillsphere/shared-types";
import { Award, Cpu, Laptop, LogOut, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";

const PERMISSION_LABELS: Record<AdminPermission, string> = {
  "analytics:read": "Dashboard & Analytics",
  "website:manage": "Website CMS & Support Inbox",
  "courses:manage": "Course Catalog, Studio & Reports",
  "students:manage": "Students, Enrollments & Certificates",
  "teachers:manage": "Teachers, Applications & Commissions",
  "features:manage": "Feature Flags & Rollouts",
  "ai:manage": "AI Usage & Quotas",
  "finance:manage": "Payments, Refunds, Payouts & Coupons",
  "marketing:manage": "Campaigns & Broadcasts",
  "settings:manage": "Platform Settings & Maintenance",
  "security:manage": "Admin RBAC, Sessions & Audit Logs",
  "system:manage": "System & DB Health",
};

interface AdminUserGovernanceModalProps {
  selectedUser: AdminUserDetailDto | null;
  currentUser: PublicUserDto | null;
  busy: boolean;
  suspendReason: string;
  roleDraft: AdminRole;
  permissionsDraft: AdminPermission[];
  teacherApprovedDraft: boolean;
  onSuspendReasonChange: (value: string) => void;
  onRoleDraftChange: (value: AdminRole) => void;
  onPermissionsDraftChange: (perms: AdminPermission[]) => void;
  onTeacherApprovedChange: (value: boolean) => void;
  onClose: () => void;
  onSuspendOrRestore: (targetStatus: "active" | "suspended") => void;
  onUpdateRole: (role: AdminRole, permissions: AdminPermission[], teacherApproved: boolean) => void;
  onUpdateAiLimit: (limit: number | null) => void;
  onDeleteUser: (userId: string) => void;
  onRevokeSession: (sessionId: string) => void;
  onRevokeAllSessions: () => void;
  onToggleEnrollmentStatus: (enrollmentId: string, nextStatus: "active" | "revoked") => void;
}

export function AdminUserGovernanceModal({
  selectedUser,
  currentUser,
  busy,
  suspendReason,
  roleDraft,
  permissionsDraft,
  teacherApprovedDraft,
  onSuspendReasonChange,
  onRoleDraftChange,
  onPermissionsDraftChange,
  onTeacherApprovedChange,
  onClose,
  onSuspendOrRestore,
  onUpdateRole,
  onUpdateAiLimit,
  onDeleteUser,
  onRevokeSession,
  onRevokeAllSessions,
  onToggleEnrollmentStatus,
}: AdminUserGovernanceModalProps) {
  const canManageStudents = hasAdminPermission(currentUser, "students:manage");
  const canManageSecurity = hasAdminPermission(currentUser, "security:manage");
  const canManageAi = hasAdminPermission(currentUser, "ai:manage");
  const isSuperAdmin = currentUser?.adminRole === "super_admin";

  const [aiLimitDraft, setAiLimitDraft] = useState("");

  useEffect(() => {
    setAiLimitDraft(
      selectedUser?.user.customDailyAiLimit ? String(selectedUser.user.customDailyAiLimit) : "",
    );
  }, [selectedUser]);

  const togglePermission = (perm: AdminPermission) => {
    if (permissionsDraft.includes(perm)) {
      onPermissionsDraftChange(permissionsDraft.filter((p) => p !== perm));
    } else {
      onPermissionsDraftChange([...permissionsDraft, perm]);
    }
  };

  return (
    <Modal
      open={Boolean(selectedUser)}
      onClose={onClose}
      title={selectedUser ? `${selectedUser.user.fullName} — Account & Access` : "User"}
    >
      {selectedUser ? (
        <div className="max-h-[78vh] space-y-4 overflow-y-auto pr-1 text-xs">
          <div className="space-y-1 rounded-xl border border-border-subtle bg-surface-bg p-3">
            <p className="font-bold text-text-main">{selectedUser.user.email}</p>
            <p className="text-text-secondary">
              Status: <strong>{selectedUser.user.status}</strong> • Role:{" "}
              <strong>{selectedUser.user.adminRole}</strong> • MFA:{" "}
              <strong>{selectedUser.user.mfaEnabled ? "Enabled" : "Off"}</strong> • Verified:{" "}
              <strong>{selectedUser.user.isEmailVerified ? "Yes" : "No"}</strong>
            </p>
            <p className="text-[11px] text-text-secondary">
              Joined {new Date(selectedUser.user.createdAt).toLocaleString()}
              {selectedUser.user.lastLoginAt
                ? ` • Last login ${new Date(selectedUser.user.lastLoginAt).toLocaleString()}`
                : ""}
            </p>
          </div>

          {canManageAi ? (
            <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3">
              <div className="min-w-[180px] flex-1">
                <Input
                  label="Custom Daily AI Limit (blank = tier default)"
                  type="number"
                  min={1}
                  max={10000}
                  value={aiLimitDraft}
                  onChange={(e) => setAiLimitDraft(e.target.value)}
                  placeholder="Default plan quota"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() =>
                  onUpdateAiLimit(aiLimitDraft.trim() ? Number(aiLimitDraft.trim()) : null)
                }
              >
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                Save AI Limit
              </Button>
            </div>
          ) : null}

          <div>
            <h3 className="font-bold text-text-main">
              Course Enrollments ({selectedUser.enrollments.length})
            </h3>
            {selectedUser.enrollments.length === 0 ? (
              <p className="mt-1 text-text-secondary">No enrollments recorded.</p>
            ) : (
              <ul className="mt-1.5 space-y-1.5">
                {selectedUser.enrollments.map((enr) => (
                  <li
                    key={enr.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle p-2"
                  >
                    <div>
                      <p className="font-semibold text-text-main">{enr.courseTitle}</p>
                      <p className="text-[11px] text-text-secondary">
                        {enr.progressPercent}% ({enr.completedLessonsCount}/
                        {enr.totalLessonsSnapshot}) • Status: {enr.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        tone={
                          enr.status === "completed"
                            ? "teal"
                            : enr.status === "revoked"
                              ? "amber"
                              : "blue"
                        }
                      >
                        {enr.status}
                      </Badge>
                      {canManageStudents ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            onToggleEnrollmentStatus(
                              enr.id,
                              enr.status === "revoked" ? "active" : "revoked",
                            )
                          }
                        >
                          {enr.status === "revoked" ? "Restore Access" : "Revoke Access"}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 font-bold text-text-main">
              <Award className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
              Certificates ({selectedUser.certificates.length})
            </h3>
            {selectedUser.certificates.length === 0 ? (
              <p className="mt-1 text-text-secondary">No certificates issued.</p>
            ) : (
              <ul className="mt-1.5 space-y-1">
                {selectedUser.certificates.map((cert) => (
                  <li
                    key={cert.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle p-2"
                  >
                    <div>
                      <span className="font-mono font-semibold text-text-main">
                        {cert.certificateNumber}
                      </span>{" "}
                      — {cert.courseTitleSnapshot}
                      {cert.revocationReason ? (
                        <span className="block text-[11px] text-amber-800 dark:text-amber-300">
                          Reason: {cert.revocationReason}
                        </span>
                      ) : null}
                    </div>
                    <Badge tone={cert.isValid ? "teal" : "amber"}>
                      {cert.isValid ? "Valid" : "Revoked"}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 font-bold text-text-main">
                <Laptop className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                Active Sessions ({selectedUser.sessions?.length ?? 0})
              </h3>
              {canManageSecurity && (selectedUser.sessions?.length ?? 0) > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={onRevokeAllSessions}
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Revoke All Sessions
                </Button>
              ) : null}
            </div>
            {(selectedUser.sessions?.length ?? 0) === 0 ? (
              <p className="mt-1 text-text-secondary">No active sessions.</p>
            ) : (
              <ul className="mt-1.5 space-y-1.5">
                {selectedUser.sessions?.map((sess) => (
                  <li
                    key={sess.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle p-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-text-main">
                        {sess.userAgent || "Unknown client"}
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        IP: {sess.ipAddress || "unknown"} • Last active{" "}
                        {new Date(sess.lastUsedAt).toLocaleString()}
                      </p>
                    </div>
                    {canManageSecurity ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => onRevokeSession(sess.id)}
                      >
                        Revoke
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="font-bold text-text-main">
              Recent Activity ({selectedUser.recentAuditActivity.length})
            </h3>
            {selectedUser.recentAuditActivity.length === 0 ? (
              <p className="mt-1 text-text-secondary">No recorded security activity.</p>
            ) : (
              <ul className="mt-1.5 max-h-36 space-y-1 overflow-y-auto">
                {selectedUser.recentAuditActivity.slice(0, 8).map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded border border-border-subtle bg-surface-bg px-2 py-1 text-[11px]"
                  >
                    <span className="font-mono font-semibold text-text-main">{log.action}</span>
                    <span className="text-text-secondary">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {canManageStudents ? (
            <div className="space-y-3 border-t border-border-subtle pt-3">
              <h3 className="font-bold text-text-main">Account Status Governance</h3>
              <Input
                label="Reason / Governance Note"
                value={suspendReason}
                onChange={(e) => onSuspendReasonChange(e.target.value)}
                placeholder="Optional reason logged into audit trail..."
              />
              <div className="flex flex-wrap justify-between gap-2">
                {selectedUser.user.status === "active" ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy || selectedUser.user.id === currentUser?.id}
                    onClick={() => onSuspendOrRestore("suspended")}
                  >
                    <ShieldAlert className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                    Suspend Account
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={busy}
                    onClick={() => onSuspendOrRestore("active")}
                  >
                    Restore Account
                  </Button>
                )}

                {canManageSecurity &&
                selectedUser.user.id !== currentUser?.id &&
                selectedUser.user.adminRole !== "super_admin" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                    onClick={() => onDeleteUser(selectedUser.user.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete Account
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          {canManageSecurity ? (
            <div className="space-y-3 border-t border-border-subtle pt-3">
              <h3 className="font-bold text-text-main">Admin Role &amp; Granular Permissions</h3>
              <div className="grid items-end gap-3 sm:grid-cols-2">
                <Select
                  label="Platform Role"
                  value={roleDraft}
                  onChange={(e) => onRoleDraftChange(e.target.value as AdminRole)}
                >
                  <option value="none">Standard User (None)</option>
                  <option value="admin">Scoped Administrator</option>
                  {isSuperAdmin ? (
                    <option value="super_admin">Primary Super Admin (Full Access)</option>
                  ) : null}
                </Select>
                <label className="flex items-center gap-2 pb-2 font-medium text-text-main">
                  <input
                    type="checkbox"
                    checked={teacherApprovedDraft}
                    onChange={(e) => onTeacherApprovedChange(e.target.checked)}
                  />
                  Approved Teacher Capability
                </label>
              </div>

              {roleDraft === "admin" ? (
                <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-text-secondary">
                    Assigned Admin Permissions
                  </p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {ALL_ADMIN_PERMISSIONS.map((perm) => (
                      <label key={perm} className="flex items-center gap-2 text-text-main">
                        <input
                          type="checkbox"
                          checked={permissionsDraft.includes(perm)}
                          onChange={() => togglePermission(perm)}
                        />
                        <span>{PERMISSION_LABELS[perm]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={busy}
                  onClick={() => onUpdateRole(roleDraft, permissionsDraft, teacherApprovedDraft)}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Save Role &amp; Permissions
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
