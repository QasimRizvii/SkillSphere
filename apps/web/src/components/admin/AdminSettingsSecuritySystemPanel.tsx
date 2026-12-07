import { useState } from "react";
import {
  ALL_ADMIN_PERMISSIONS,
  type AdminAuditLogDto,
  type AdminPermission,
  type AdminSystemHealthDto,
  type AdminUserSummaryDto,
  type PlatformSettingsDto,
} from "@skillsphere/shared-types";
import { Database, HardDrive, Lock, Plus, RefreshCw, ShieldCheck, Sliders } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/FormControls";

const PERM_LABEL: Record<AdminPermission, string> = {
  "analytics:read": "Dashboard & Analytics",
  "website:manage": "Website CMS & Support",
  "courses:manage": "Courses & Categories",
  "students:manage": "Students & Certificates",
  "teachers:manage": "Teachers & Commissions",
  "features:manage": "Feature Flags",
  "ai:manage": "AI Management & Quotas",
  "finance:manage": "Payments & Coupons",
  "marketing:manage": "Campaigns & Broadcasts",
  "settings:manage": "Platform Settings",
  "security:manage": "Admins, RBAC & Audit Logs",
  "system:manage": "System & DB Health",
};

interface AdminSettingsPanelProps {
  settings: PlatformSettingsDto;
  busy: boolean;
  onChange: (next: PlatformSettingsDto) => void;
  onSave: () => void;
}

export function AdminSettingsPanel({ settings, busy, onChange, onSave }: AdminSettingsPanelProps) {
  return (
    <Card>
      <CardContent className="space-y-5 p-4 text-xs">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-brand-primary" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-text-main">
              Platform Settings, Branding &amp; Access Controls
            </h2>
            <p className="text-text-secondary">
              Configure branding, theme defaults, regional currency/timezone, registration gates,
              and global AI quotas.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Platform Brand Name"
            value={settings.siteName}
            onChange={(e) => onChange({ ...settings, siteName: e.target.value })}
          />
          <Input
            label="Brand Tagline"
            value={settings.tagline}
            onChange={(e) => onChange({ ...settings, tagline: e.target.value })}
          />
          <Input
            label="Support Email"
            type="email"
            value={settings.supportEmail}
            onChange={(e) => onChange({ ...settings, supportEmail: e.target.value })}
          />
          <Input
            label="Support Phone (optional)"
            value={settings.supportPhone ?? ""}
            onChange={(e) => onChange({ ...settings, supportPhone: e.target.value })}
          />
          <Input
            label="Logo Image URL (optional)"
            value={settings.logoUrl ?? ""}
            onChange={(e) => onChange({ ...settings, logoUrl: e.target.value || null })}
          />
          <Input
            label="Favicon URL (optional)"
            value={settings.faviconUrl ?? ""}
            onChange={(e) => onChange({ ...settings, faviconUrl: e.target.value || null })}
          />
          <Input
            label="Legal / Copyright Entity"
            value={settings.copyrightEntity ?? settings.siteName}
            onChange={(e) => onChange({ ...settings, copyrightEntity: e.target.value })}
          />
          <Input
            label="Default Support Address"
            value={settings.supportAddress ?? ""}
            onChange={(e) => onChange({ ...settings, supportAddress: e.target.value })}
          />
        </div>

        <div className="grid gap-4 rounded-xl border border-border-subtle bg-surface-bg p-3 sm:grid-cols-4">
          <Select
            label="Default Theme"
            value={settings.defaultTheme ?? "system"}
            onChange={(e) =>
              onChange({
                ...settings,
                defaultTheme: e.target.value as "system" | "light" | "dark",
              })
            }
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </Select>
          <Input
            label="Accent Hex"
            value={settings.accentColor ?? "#7c3aed"}
            onChange={(e) => onChange({ ...settings, accentColor: e.target.value })}
          />
          <Select
            label="Default Currency"
            value={settings.defaultCurrency ?? "INR"}
            onChange={(e) =>
              onChange({ ...settings, defaultCurrency: e.target.value as "INR" | "USD" })
            }
          >
            <option value="INR">INR (₹)</option>
            <option value="USD">USD ($)</option>
          </Select>
          <Input
            label="Default Timezone"
            value={settings.defaultTimezone ?? "UTC"}
            onChange={(e) => onChange({ ...settings, defaultTimezone: e.target.value })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Free Tier Daily AI Limit"
            type="number"
            min={1}
            max={1000}
            value={String(settings.freeDailyAiLimit)}
            onChange={(e) =>
              onChange({ ...settings, freeDailyAiLimit: Number(e.target.value) || 10 })
            }
          />
          <Input
            label="Pro Tier Daily AI Limit"
            type="number"
            min={1}
            max={5000}
            value={String(settings.proDailyAiLimit)}
            onChange={(e) =>
              onChange({ ...settings, proDailyAiLimit: Number(e.target.value) || 60 })
            }
          />
        </div>

        <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-text-secondary">
            Email Delivery Status:{" "}
            <Badge tone={settings.emailConfigured ? "teal" : "neutral"}>
              {settings.emailProviderSummary ?? "Development fallback"}
            </Badge>
          </p>
          <label className="flex items-center gap-2 font-medium text-text-main">
            <input
              type="checkbox"
              checked={settings.allowRegistration}
              onChange={(e) => onChange({ ...settings, allowRegistration: e.target.checked })}
            />
            Allow new user registration
          </label>
          <label className="flex items-center gap-2 font-medium text-text-main">
            <input
              type="checkbox"
              checked={settings.allowTeacherApplications}
              onChange={(e) =>
                onChange({ ...settings, allowTeacherApplications: e.target.checked })
              }
            />
            Allow new teacher onboarding applications
          </label>
          <label className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300">
            <input
              type="checkbox"
              checked={settings.maintenanceMode}
              onChange={(e) => onChange({ ...settings, maintenanceMode: e.target.checked })}
            />
            Enable Platform Maintenance Mode (locks public routes with HTTP 503)
          </label>
          <Textarea
            label="Maintenance Banner / 503 Message"
            rows={2}
            value={settings.maintenanceMessage}
            onChange={(e) => onChange({ ...settings, maintenanceMessage: e.target.value })}
          />
        </div>

        <div className="flex justify-end">
          <Button type="button" variant="primary" size="sm" disabled={busy} onClick={onSave}>
            Save Platform Settings
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface AdminSecurityPanelProps {
  admins: AdminUserSummaryDto[];
  auditLogs: AdminAuditLogDto[];
  isSuperAdmin: boolean;
  busy: boolean;
  onCreateAdmin: (input: {
    fullName: string;
    email: string;
    password: string;
    adminRole: "admin" | "super_admin";
    adminPermissions: AdminPermission[];
  }) => Promise<void>;
  onInspectAdmin: (userId: string) => void;
  onFilterAudit: (status: "all" | "success" | "denied" | "failure", action: string) => void;
}

export function AdminSecurityPanel({
  admins,
  auditLogs,
  isSuperAdmin,
  busy,
  onCreateAdmin,
  onInspectAdmin,
  onFilterAudit,
}: AdminSecurityPanelProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "super_admin">("admin");
  const [perms, setPerms] = useState<AdminPermission[]>(["analytics:read", "courses:manage"]);

  const [auditStatus, setAuditStatus] = useState<"all" | "success" | "denied" | "failure">("all");
  const [auditAction, setAuditAction] = useState("");

  const togglePerm = (p: AdminPermission) => {
    setPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  return (
    <div className="space-y-6 text-xs">
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-text-main">
                Administrator Accounts &amp; Granular RBAC
              </h2>
              <p className="text-text-secondary">
                Create scoped team administrators with explicit permissions. Primary Super Admins
                retain full privileges and cannot lock themselves out.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              label="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ayesha Kapoor"
            />
            <Input
              label="Admin Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ayesha@skillsphere.ai"
            />
            <Input
              label="Initial Strong Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 chars, mixed case + symbol"
            />
            <Select
              label="Admin Role"
              value={role}
              onChange={(e) => setRole(e.target.value as "admin" | "super_admin")}
            >
              <option value="admin">Scoped Admin</option>
              {isSuperAdmin ? <option value="super_admin">Super Admin</option> : null}
            </Select>
          </div>

          {role === "admin" ? (
            <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-text-secondary">
                Select Permissions
              </p>
              <div className="grid gap-1.5 sm:grid-cols-3">
                {ALL_ADMIN_PERMISSIONS.map((p) => (
                  <label key={p} className="flex items-center gap-2 text-text-main">
                    <input
                      type="checkbox"
                      checked={perms.includes(p)}
                      onChange={() => togglePerm(p)}
                    />
                    <span>{PERM_LABEL[p]}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={
              busy || fullName.trim().length < 2 || !email.includes("@") || password.length < 8
            }
            onClick={async () => {
              await onCreateAdmin({
                fullName: fullName.trim(),
                email: email.trim(),
                password,
                adminRole: role,
                adminPermissions: role === "super_admin" ? [...ALL_ADMIN_PERMISSIONS] : perms,
              });
              setFullName("");
              setEmail("");
              setPassword("");
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Create Administrator
          </Button>

          <div className="space-y-2 border-t border-border-subtle pt-3">
            {admins.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-text-main">{a.fullName}</strong>
                    <Badge tone={a.adminRole === "super_admin" ? "violet" : "blue"}>
                      {a.adminRole}
                    </Badge>
                    <Badge tone={a.mfaEnabled ? "teal" : "amber"}>
                      {a.mfaEnabled ? "MFA Active" : "MFA Off"}
                    </Badge>
                  </div>
                  <p className="text-text-secondary">
                    {a.email} • {a.adminPermissions.length} permissions
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onInspectAdmin(a.id)}
                >
                  Edit Permissions / Sessions
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-main">
                <Lock className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                Immutable Security &amp; Admin Audit Logs
              </h3>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-40">
                <Input
                  label="Action filter"
                  value={auditAction}
                  onChange={(e) => setAuditAction(e.target.value)}
                  placeholder="admin.login"
                />
              </div>
              <div className="w-32">
                <Select
                  label="Outcome"
                  value={auditStatus}
                  onChange={(e) =>
                    setAuditStatus(e.target.value as "all" | "success" | "denied" | "failure")
                  }
                >
                  <option value="all">All</option>
                  <option value="success">Success</option>
                  <option value="denied">Denied</option>
                  <option value="failure">Failure</option>
                </Select>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onFilterAudit(auditStatus, auditAction.trim())}
              >
                Filter
              </Button>
            </div>
          </div>

          <div className="max-h-80 space-y-1.5 overflow-y-auto">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-bg px-3 py-2"
              >
                <div>
                  <span className="font-mono font-bold text-text-main">{log.action}</span>{" "}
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
                  <p className="text-[11px] text-text-secondary">
                    Actor: {log.actorEmail ?? log.actorId ?? "anonymous"} ({log.actorRole ?? "n/a"})
                    • Target: {log.targetType}/{log.targetId}
                  </p>
                </div>
                <span className="text-[11px] text-text-secondary">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function AdminSystemHealthPanel({
  system,
  onRefresh,
}: {
  system: AdminSystemHealthDto;
  onRefresh: () => void;
}) {
  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-text-main">
            System Health, Database &amp; Backup Telemetry
          </h2>
          <p className="text-text-secondary">
            Read-only infrastructure diagnostics checked at{" "}
            {new Date(system.checkedAt).toLocaleTimeString()} · Node {system.nodeVersion} ·{" "}
            {system.environment}
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onRefresh}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Recheck Health
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="space-y-1 p-4">
            <div className="flex items-center justify-between text-text-secondary">
              <span>Database</span>
              <Database className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            </div>
            <Badge tone={system.database.status === "connected" ? "teal" : "amber"}>
              {system.database.status}
            </Badge>
            <p className="text-[11px] text-text-secondary">
              {system.database.name} · Latency {system.database.latencyMs}ms ·{" "}
              {system.database.collectionsCount} collections
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <div className="flex items-center justify-between text-text-secondary">
              <span>Media Storage</span>
              <HardDrive className="h-4 w-4 text-brand-secondary" aria-hidden="true" />
            </div>
            <p className="text-lg font-extrabold text-text-main">
              {system.storage.totalFiles} files
            </p>
            <p className="text-[11px] text-text-secondary">
              {(system.storage.totalBytes / 1024).toFixed(1)} KB in {system.storage.basePath}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <span className="text-text-secondary">AI &amp; Email Subsystems</span>
            <p className="font-bold text-text-main">
              AI: {system.ai.status} · Email: {system.email.configured ? "SMTP Active" : "Console"}
            </p>
            <p className="text-[11px] text-text-secondary">
              Model {system.ai.model} · Uptime {Math.floor(system.uptimeSeconds / 60)}m
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <span className="text-text-secondary">Maintenance State</span>
            <Badge tone={system.maintenanceMode ? "amber" : "teal"}>
              {system.maintenanceMode ? "Maintenance Enabled" : "Live Traffic"}
            </Badge>
            <p className="text-[11px] text-text-secondary">Release v{system.releaseVersion}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <h3 className="text-sm font-bold text-text-main">
            Database Collections &amp; Backup Runbook Summary
          </h3>
          <p className="text-text-secondary">{system.backup.recommendedSchedule}</p>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {system.backup.collectionSummary.map((col) => (
              <div
                key={col.name}
                className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface-bg px-3 py-2"
              >
                <span className="font-mono text-text-main">{col.name}</span>
                <Badge tone="neutral">{col.count}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
