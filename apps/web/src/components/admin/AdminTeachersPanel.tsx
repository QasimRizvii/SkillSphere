import { useState } from "react";
import type {
  AdminTeacherDirectoryItemDto,
  ApplicationReviewAction,
  TeacherApplicationDto,
} from "@skillsphere/shared-types";
import { CheckCircle2, Download, GraduationCap, Percent, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Textarea } from "@/components/ui/FormControls";

interface AdminTeachersPanelProps {
  applications: TeacherApplicationDto[];
  teachers: AdminTeacherDirectoryItemDto[];
  busy: boolean;
  onReviewApplication: (
    applicationId: string,
    action: ApplicationReviewAction,
    notes: string,
  ) => Promise<void>;
  onDownloadDocument: (applicationId: string, docId: string, originalName: string) => void;
  onUpdateTeacherCommission: (profileId: string, customCommissionPercent: number | null) => void;
}

export function AdminTeachersPanel({
  applications,
  teachers,
  busy,
  onReviewApplication,
  onDownloadDocument,
  onUpdateTeacherCommission,
}: AdminTeachersPanelProps) {
  const [subTab, setSubTab] = useState<"applications" | "directory">("applications");
  const [reviewNotes, setReviewNotes] = useState("");
  const [commissionDrafts, setCommissionDrafts] = useState<Record<string, string>>({});

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={subTab === "applications" ? "primary" : "outline"}
          onClick={() => setSubTab("applications")}
        >
          Applications ({applications.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={subTab === "directory" ? "primary" : "outline"}
          onClick={() => setSubTab("directory")}
        >
          <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
          Teachers &amp; Revenue Split ({teachers.length})
        </Button>
      </div>

      {subTab === "applications" ? (
        <Card>
          <CardContent className="space-y-4 p-4 text-xs">
            <Textarea
              label="Reviewer Note (sent to applicant when requesting changes or rejecting)"
              rows={2}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Provide clear feedback for the applicant..."
            />

            {applications.length === 0 ? (
              <p className="py-6 text-center text-text-secondary">
                No teacher applications in queue.
              </p>
            ) : (
              <div className="space-y-3">
                {applications.map((app) => (
                  <div
                    key={app.id}
                    className="space-y-2.5 rounded-xl border border-border-subtle bg-surface-bg p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm text-text-main">
                            {app.applicantName ?? app.headline}
                          </strong>
                          <Badge tone={app.status === "approved" ? "teal" : "blue"}>
                            {app.status.replace("_", " ")}
                          </Badge>
                        </div>
                        <p className="text-text-secondary">
                          {app.applicantEmail ?? app.userId} • {app.yearsOfExperience}y exp •{" "}
                          {app.expertiseAreas.join(", ")}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {app.status === "submitted" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              void onReviewApplication(app.id, "start_review", reviewNotes)
                            }
                          >
                            Start Review
                          </Button>
                        ) : null}
                        {app.status !== "approved" && app.status !== "rejected" ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              disabled={busy}
                              onClick={() =>
                                void onReviewApplication(app.id, "approve", reviewNotes)
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Approve
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                void onReviewApplication(app.id, "request_changes", reviewNotes)
                              }
                            >
                              Request Changes
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() =>
                                void onReviewApplication(app.id, "reject", reviewNotes)
                              }
                            >
                              <XCircle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                              Reject
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <p className="text-text-main">{app.bio}</p>
                    {app.documents.length > 0 ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {app.documents.map((doc) => (
                          <Button
                            key={doc.documentId}
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              onDownloadDocument(app.id, doc.documentId, doc.originalName)
                            }
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            {doc.documentType}: {doc.originalName}
                          </Button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="space-y-3 p-4 text-xs">
            <div>
              <h3 className="text-sm font-bold text-text-main">
                Verified Teachers Directory &amp; Custom Platform Commission
              </h3>
              <p className="text-text-secondary">
                Set per-teacher platform fee percentages (leave blank to use global platform
                default).
              </p>
            </div>
            {teachers.length === 0 ? (
              <p className="py-6 text-center text-text-secondary">
                No verified educators approved yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {teachers.map((t) => {
                  const val =
                    commissionDrafts[t.profileId] ??
                    (t.customCommissionPercent !== null && t.customCommissionPercent !== undefined
                      ? String(t.customCommissionPercent)
                      : "");
                  return (
                    <div
                      key={t.profileId}
                      className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm text-text-main">{t.displayName}</strong>
                          <Badge tone="teal">
                            Platform Fee: {t.effectiveCommissionPercent}%
                            {t.customCommissionPercent !== null ? " (Custom)" : " (Default)"}
                          </Badge>
                        </div>
                        <p className="text-text-secondary">
                          {t.email} • {t.publishedCoursesCount}/{t.coursesCount} courses •{" "}
                          {t.totalEnrollments} learners
                        </p>
                        <p className="text-[11px] text-text-secondary">
                          Gross: ₹{t.grossRevenueInr.toLocaleString()}
                          {t.grossRevenueUsd > 0 ? ` · $${t.grossRevenueUsd}` : ""} • Paid out: ₹
                          {t.totalPaidOutInr.toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-end gap-2">
                        <div className="w-44">
                          <Input
                            label="Platform Fee Override (%)"
                            type="number"
                            min={0}
                            max={95}
                            value={val}
                            onChange={(e) =>
                              setCommissionDrafts((prev) => ({
                                ...prev,
                                [t.profileId]: e.target.value,
                              }))
                            }
                            placeholder="Global default"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            onUpdateTeacherCommission(
                              t.profileId,
                              val.trim() ? Number(val.trim()) : null,
                            )
                          }
                        >
                          <Percent className="h-3.5 w-3.5" aria-hidden="true" />
                          Save Split
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
