import type { AdminRole, OwnerUserDetailDto } from "@skillsphere/shared-types";
import { Award, Laptop, LogOut, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";

interface OwnerUserGovernanceModalProps {
  selectedUser: OwnerUserDetailDto | null;
  currentUserId?: string;
  isOwner: boolean;
  busy: boolean;
  suspendReason: string;
  roleDraft: "none" | "admin" | "owner";
  teacherApprovedDraft: boolean;
  onSuspendReasonChange: (value: string) => void;
  onRoleDraftChange: (value: "none" | "admin" | "owner") => void;
  onTeacherApprovedChange: (value: boolean) => void;
  onClose: () => void;
  onSuspendOrRestore: (targetStatus: "active" | "suspended") => void;
  onUpdateRole: (role: Exclude<AdminRole, "super_admin">, teacherApproved: boolean) => void;
  onRevokeSession: (sessionId: string) => void;
  onRevokeAllSessions: () => void;
  onToggleEnrollmentStatus: (enrollmentId: string, nextStatus: "active" | "revoked") => void;
}

export function OwnerUserGovernanceModal({
  selectedUser,
  currentUserId,
  isOwner,
  busy,
  suspendReason,
  roleDraft,
  teacherApprovedDraft,
  onSuspendReasonChange,
  onRoleDraftChange,
  onTeacherApprovedChange,
  onClose,
  onSuspendOrRestore,
  onUpdateRole,
  onRevokeSession,
  onRevokeAllSessions,
  onToggleEnrollmentStatus,
}: OwnerUserGovernanceModalProps) {
  return (
    <Modal
      open={Boolean(selectedUser)}
      onClose={onClose}
      title={selectedUser ? `${selectedUser.user.fullName} — Account & Governance` : "User"}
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

          {/* Enrollments */}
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
                      {isOwner ? (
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

          {/* Certificates */}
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
                        <span className="block text-[11px] text-amber-800">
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

          {/* Active Sessions */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 font-bold text-text-main">
                <Laptop className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                Active Sessions ({selectedUser.sessions?.length ?? 0})
              </h3>
              {isOwner && (selectedUser.sessions?.length ?? 0) > 0 ? (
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
                    {isOwner ? (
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

          {/* User-Scoped Audit Trail */}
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

          {/* Owner Governance Actions */}
          {isOwner ? (
            <div className="space-y-3 border-t border-border-subtle pt-3">
              <h3 className="font-bold text-text-main">Owner Governance Controls</h3>
              <Input
                label="Reason / Governance Note"
                value={suspendReason}
                onChange={(e) => onSuspendReasonChange(e.target.value)}
                placeholder="Optional reason logged into audit trail..."
              />
              <div className="flex flex-wrap gap-2">
                {selectedUser.user.status === "active" ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy || selectedUser.user.id === currentUserId}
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
              </div>

              <div className="grid items-end gap-3 pt-2 sm:grid-cols-2">
                <Select
                  label="Platform Role"
                  value={roleDraft}
                  onChange={(e) => onRoleDraftChange(e.target.value as "none" | "admin" | "owner")}
                >
                  <option value="none">Standard User (None)</option>
                  <option value="admin">Admin</option>
                  <option value="owner">Platform Owner</option>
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
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    onUpdateRole(
                      roleDraft as Exclude<AdminRole, "super_admin">,
                      teacherApprovedDraft,
                    )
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
  );
}
