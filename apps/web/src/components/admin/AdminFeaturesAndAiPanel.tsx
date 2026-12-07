import { useState } from "react";
import type { AdminAiOverviewDto, FeatureFlagDto, FeatureFlagKey } from "@skillsphere/shared-types";
import { Cpu, SlidersHorizontal } from "lucide-react";
import { AdminBarChart } from "@/components/admin/AdminCharts";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/FormControls";

interface AdminFeaturesPanelProps {
  flags: FeatureFlagDto[];
  busy: boolean;
  onUpdateFlag: (
    key: FeatureFlagKey,
    patch: {
      enabled: boolean;
      rolloutPercent: number;
      allowedRoles: Array<"all" | "student" | "teacher" | "admin">;
      scheduledStartAt: string | null;
      scheduledEndAt: string | null;
    },
  ) => void;
}

export function AdminFeaturesPanel({ flags, busy, onUpdateFlag }: AdminFeaturesPanelProps) {
  const [rollouts, setRollouts] = useState<Record<string, string>>({});

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-brand-primary" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-text-main">Feature Flags &amp; Rollouts</h2>
            <p className="text-xs text-text-secondary">
              Safely enable, disable, stage rollouts, or restrict platform capabilities by user role
              without altering stored records.
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {flags.map((flag) => {
            const rolloutVal = Number(rollouts[flag.key] ?? String(flag.rolloutPercent));
            return (
              <div
                key={flag.key}
                className="space-y-2.5 rounded-xl border border-border-subtle bg-surface-bg p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm text-text-main">{flag.name}</strong>
                      <Badge tone={flag.enabled ? "teal" : "amber"}>
                        {flag.enabled ? "Enabled" : "Disabled"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-text-secondary">{flag.description}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={flag.enabled ? "outline" : "primary"}
                    disabled={busy}
                    onClick={() =>
                      onUpdateFlag(flag.key, {
                        enabled: !flag.enabled,
                        rolloutPercent: rolloutVal,
                        allowedRoles: flag.allowedRoles,
                        scheduledStartAt: flag.scheduledStartAt,
                        scheduledEndAt: flag.scheduledEndAt,
                      })
                    }
                  >
                    {flag.enabled ? "Turn Off" : "Turn On"}
                  </Button>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-2 border-t border-border-subtle pt-2">
                  <div className="w-28">
                    <Input
                      label="Rollout %"
                      type="number"
                      min={0}
                      max={100}
                      value={rollouts[flag.key] ?? String(flag.rolloutPercent)}
                      onChange={(e) =>
                        setRollouts((prev) => ({ ...prev, [flag.key]: e.target.value }))
                      }
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["all", "student", "teacher", "admin"] as const).map((r) => {
                      const active = flag.allowedRoles.includes(r);
                      return (
                        <Button
                          key={r}
                          type="button"
                          size="sm"
                          variant={active ? "primary" : "ghost"}
                          disabled={busy}
                          onClick={() => {
                            let nextRoles: Array<"all" | "student" | "teacher" | "admin">;
                            if (r === "all") {
                              nextRoles = ["all"];
                            } else {
                              const cleaned = flag.allowedRoles.filter((x) => x !== "all");
                              nextRoles = active ? cleaned.filter((x) => x !== r) : [...cleaned, r];
                              if (nextRoles.length === 0) nextRoles = ["all"];
                            }
                            onUpdateFlag(flag.key, {
                              enabled: flag.enabled,
                              rolloutPercent: rolloutVal,
                              allowedRoles: nextRoles,
                              scheduledStartAt: flag.scheduledStartAt,
                              scheduledEndAt: flag.scheduledEndAt,
                            });
                          }}
                        >
                          {r}
                        </Button>
                      );
                    })}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      onUpdateFlag(flag.key, {
                        enabled: flag.enabled,
                        rolloutPercent: Math.max(0, Math.min(100, rolloutVal || 0)),
                        allowedRoles: flag.allowedRoles,
                        scheduledStartAt: flag.scheduledStartAt,
                        scheduledEndAt: flag.scheduledEndAt,
                      })
                    }
                  >
                    Save
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

interface AdminAiPanelProps {
  aiOverview: AdminAiOverviewDto;
  busy: boolean;
  onSaveUserAiLimit: (userId: string, customDailyAiLimit: number | null) => void;
}

export function AdminAiPanel({ aiOverview, busy, onSaveUserAiLimit }: AdminAiPanelProps) {
  const [userLimits, setUserLimits] = useState<Record<string, string>>({});

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="space-y-1 p-4">
            <span className="text-xs text-text-secondary">AI Engine Status</span>
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              <Badge tone={aiOverview.healthStatus === "healthy" ? "teal" : "amber"}>
                {aiOverview.healthStatus === "healthy" ? "Connected" : "Deterministic Fallback"}
              </Badge>
            </div>
            <p className="text-[11px] text-text-secondary">
              {aiOverview.providerName} · {aiOverview.modelName}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <span className="text-xs text-text-secondary">30-Day AI Events</span>
            <p className="text-2xl font-extrabold text-text-main">{aiOverview.totalEvents30d}</p>
            <p className="text-[11px] text-text-secondary">
              {aiOverview.eventsToday} requests today
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <span className="text-xs text-text-secondary">Active AI Users (30d)</span>
            <p className="text-2xl font-extrabold text-text-main">{aiOverview.activeUsers30d}</p>
            <p className="text-[11px] text-text-secondary">
              Defaults: Free {aiOverview.freeDailyAiLimit}/d · Pro {aiOverview.proDailyAiLimit}/d
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <span className="text-xs text-text-secondary">Estimated 30-Day API Cost</span>
            <p className="text-2xl font-extrabold text-text-main">
              ${aiOverview.estimatedCostUsd30d.toFixed(4)}
            </p>
            <p className="text-[11px] text-text-secondary">Provider keys stay server-side only</p>
          </CardContent>
        </Card>
      </div>

      <AdminBarChart
        title="14-Day AI Request Volume"
        subtitle="Combined AI Tutor, Roadmap, Topic Explainer, Assessment Assist & Quiz Generator calls"
        color="#7c3aed"
        points={aiOverview.dailySeries.map((d) => ({ label: d.date, value: d.events }))}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-4 text-xs">
            <h3 className="text-sm font-bold text-text-main">Usage by AI Tool</h3>
            {aiOverview.featureBreakdown.length === 0 ? (
              <p className="text-text-secondary">No AI calls recorded in the last 30 days.</p>
            ) : (
              <div className="space-y-2">
                {aiOverview.featureBreakdown.map((item) => (
                  <div
                    key={item.feature}
                    className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface-bg px-3 py-2"
                  >
                    <span className="font-semibold text-text-main">
                      {item.feature.replace(/_/g, " ")}
                    </span>
                    <span className="text-text-secondary">
                      {item.events} events • ${item.estimatedCostUsd.toFixed(4)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-4 text-xs">
            <h3 className="text-sm font-bold text-text-main">
              Top AI Users &amp; Custom Daily Quota Overrides
            </h3>
            {aiOverview.topUsers.length === 0 ? (
              <p className="text-text-secondary">No user AI activity in the last 30 days.</p>
            ) : (
              <div className="space-y-2">
                {aiOverview.topUsers.map((u) => {
                  const val =
                    userLimits[u.userId] ??
                    (u.customDailyAiLimit ? String(u.customDailyAiLimit) : "");
                  return (
                    <div
                      key={u.userId}
                      className="flex flex-wrap items-end justify-between gap-2 rounded-lg border border-border-subtle bg-surface-bg p-2.5"
                    >
                      <div>
                        <p className="font-semibold text-text-main">{u.fullName}</p>
                        <p className="text-[11px] text-text-secondary">
                          {u.email} • {u.events30d} events ({u.subscriptionTier})
                        </p>
                      </div>
                      <div className="flex items-end gap-1.5">
                        <div className="w-28">
                          <Input
                            label="Custom/d"
                            type="number"
                            min={1}
                            max={10000}
                            value={val}
                            onChange={(e) =>
                              setUserLimits((prev) => ({ ...prev, [u.userId]: e.target.value }))
                            }
                            placeholder="Default"
                          />
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            onSaveUserAiLimit(u.userId, val.trim() ? Number(val.trim()) : null)
                          }
                        >
                          Apply
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
