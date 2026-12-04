import { useCallback, useEffect, useState } from "react";
import type {
  ApplicationReviewAction,
  TeacherApplicationDto,
  TeacherApplicationStatus,
} from "@skillsphere/shared-types";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { SkillSphereSymbol } from "@/components/brand/SkillSphereLogo";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Textarea } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import {
  downloadApplicationDocument,
  getAdminTeacherApplication,
  listAdminTeacherApplications,
  reviewAdminTeacherApplication,
} from "@/services/teacherService";

const FILTER_STATUSES: Array<{ value: "all" | TeacherApplicationStatus; label: string }> = [
  { value: "all", label: "All" },
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under Review" },
  { value: "changes_requested", label: "Changes Requested" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "draft", label: "Drafts" },
];

const STATUS_BADGE_TONE: Record<
  TeacherApplicationStatus,
  "neutral" | "blue" | "amber" | "teal" | "violet"
> = {
  draft: "neutral",
  submitted: "blue",
  under_review: "violet",
  changes_requested: "amber",
  approved: "teal",
  rejected: "neutral",
};

export function AdminTeacherApplicationsPage() {
  const [statusFilter, setStatusFilter] = useState<"all" | TeacherApplicationStatus>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);

  const [applications, setApplications] = useState<TeacherApplicationDto[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedApp, setSelectedApp] = useState<TeacherApplicationDto | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const loadList = useCallback(async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const result = await listAdminTeacherApplications({
        status: statusFilter,
        search: searchTerm.trim(),
        page,
        limit: 15,
      });
      setApplications(result.items);
      setTotalItems(result.pagination.totalItems);
      setTotalPages(result.pagination.totalPages);

      if (result.items.length > 0 && !selectedApp) {
        setSelectedApp(result.items[0] ?? null);
      } else if (selectedApp) {
        const match = result.items.find((item) => item.id === selectedApp.id);
        if (match) {
          setSelectedApp(match);
        }
      }
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Failed to load teacher applications.");
    } finally {
      setIsLoadingList(false);
    }
  }, [page, searchTerm, selectedApp, statusFilter]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const handleSelectApplication = async (applicationId: string) => {
    setActionError(null);
    setActionNotice(null);
    try {
      const detail = await getAdminTeacherApplication(applicationId);
      setSelectedApp(detail.application);
      setReviewNotes(detail.application.reviewNotes || "");
    } catch (error) {
      setActionError(
        error instanceof ApiClientError ? error.message : "Unable to load application detail.",
      );
    }
  };

  const handleDownloadDocument = async (
    applicationId: string,
    documentId: string,
    originalName: string,
  ) => {
    setActionError(null);
    try {
      const blob = await downloadApplicationDocument(applicationId, documentId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = originalName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setActionError("Unable to download document.");
    }
  };

  const handleReviewAction = async (action: ApplicationReviewAction) => {
    if (!selectedApp) return;
    setActionError(null);
    setActionNotice(null);

    const trimmedNotes = reviewNotes.trim();
    if ((action === "request_changes" || action === "reject") && trimmedNotes.length < 10) {
      setActionError(
        "Provide at least 10 characters of review notes when requesting changes or rejecting.",
      );
      return;
    }

    setIsSubmittingReview(true);
    try {
      const updated = await reviewAdminTeacherApplication(selectedApp.id, {
        action,
        notes: trimmedNotes,
      });
      setSelectedApp(updated.application);
      setActionNotice(
        `Decision "${action.replace("_", " ")}" saved. Status is now "${updated.application.status}".`,
      );
      await loadList();
    } catch (error) {
      setActionError(
        error instanceof ApiClientError ? error.message : "Failed to record review decision.",
      );
    } finally {
      setIsSubmittingReview(false);
    }
  };

  return (
    <div className="bg-surface-bg py-10 sm:py-14">
      <PageMeta
        title="Admin · Teacher Applications"
        description="Review educator onboarding applications, inspect verification documents, and approve teaching access."
      />
      <Container>
        <div className="mb-3 inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-card px-3 py-1.5">
          <SkillSphereSymbol variant="light" size={22} alt="SkillSphere Admin Console" />
          <span className="text-xs font-semibold text-text-main">SkillSphere Admin Console</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeading
            eyebrow="Administrator Console"
            title="Teacher Applications Review"
            description="Inspect applicant credentials, securely download documents, and manage educator approvals."
          />
          <div className="flex flex-wrap items-center gap-2">
            <LinkButton to="/admin/courses" variant="outline" size="sm">
              Course Moderation
            </LinkButton>
            <Button variant="outline" size="sm" onClick={() => void loadList()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh Queue
            </Button>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-card p-4 sm:flex-row sm:items-end sm:justify-between">
          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="Application status filters"
          >
            {FILTER_STATUSES.map((item) => (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={statusFilter === item.value}
                onClick={() => {
                  setStatusFilter(item.value);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  statusFilter === item.value
                    ? "bg-brand-primary text-white"
                    : "bg-surface-bg text-text-secondary hover:text-text-main"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-72">
            <Input
              label="Search applications"
              placeholder="Name, email, headline, or skill..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {isLoadingList ? (
              <Card>
                <CardContent>
                  <p className="text-sm text-text-secondary">Loading applications queue...</p>
                </CardContent>
              </Card>
            ) : listError ? (
              <Card>
                <CardContent>
                  <p className="text-sm text-red-600">{listError}</p>
                </CardContent>
              </Card>
            ) : applications.length === 0 ? (
              <Card>
                <CardContent className="text-center">
                  <Search className="mx-auto h-6 w-6 text-text-secondary" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-text-main">
                    No matching applications
                  </p>
                  <p className="mt-1 text-xs text-text-secondary">
                    Adjust your status filter or search query.
                  </p>
                </CardContent>
              </Card>
            ) : (
              applications.map((item) => {
                const isSelected = selectedApp?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleSelectApplication(item.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? "border-brand-primary bg-surface-card ring-2 ring-brand-primary/20"
                        : "border-border-subtle bg-surface-card hover:border-brand-primary/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-text-main">
                          {item.applicantName ?? "Applicant"}
                        </p>
                        <p className="text-xs text-text-secondary">
                          {item.applicantEmail ?? item.userId}
                        </p>
                      </div>
                      <Badge tone={STATUS_BADGE_TONE[item.status]}>
                        {item.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs text-text-main">{item.headline}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between text-[11px] text-text-secondary">
                      <span>{item.documents.length} doc(s)</span>
                      <span>
                        {item.submittedAt
                          ? `Submitted ${new Date(item.submittedAt).toLocaleDateString()}`
                          : "Draft"}
                      </span>
                    </div>
                  </button>
                );
              })
            )}

            {totalPages > 1 ? (
              <div className="flex items-center justify-between pt-2 text-xs text-text-secondary">
                <span>
                  Page {page} of {totalPages} ({totalItems} total)
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-7">
            {selectedApp ? (
              <Card>
                <CardContent className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
                    <div>
                      <h2 className="text-xl font-bold text-text-main">
                        {selectedApp.applicantName ?? "Applicant"}
                      </h2>
                      <p className="text-xs text-text-secondary">
                        {selectedApp.applicantEmail ?? selectedApp.userId}
                      </p>
                      <p className="mt-2 text-sm font-semibold text-text-main">
                        {selectedApp.headline}
                      </p>
                    </div>
                    <Badge tone={STATUS_BADGE_TONE[selectedApp.status]}>
                      {selectedApp.status.replace("_", " ")}
                    </Badge>
                  </div>

                  {actionNotice ? (
                    <div
                      role="status"
                      className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
                    >
                      {actionNotice}
                    </div>
                  ) : null}

                  {actionError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                    >
                      {actionError}
                    </div>
                  ) : null}

                  <div className="space-y-2 text-sm">
                    <h3 className="font-semibold text-text-main">Teaching Bio</h3>
                    <p className="whitespace-pre-line text-text-secondary">{selectedApp.bio}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {selectedApp.expertiseAreas.map((skill) => (
                        <Badge key={skill} tone="violet">
                          {skill}
                        </Badge>
                      ))}
                      {selectedApp.languages.map((lang) => (
                        <Badge key={lang} tone="blue">
                          {lang}
                        </Badge>
                      ))}
                      <Badge tone="neutral">{selectedApp.yearsOfExperience} yrs exp</Badge>
                    </div>
                  </div>

                  {selectedApp.portfolioUrl || selectedApp.linkedinUrl ? (
                    <div className="flex flex-wrap gap-4 text-xs">
                      {selectedApp.portfolioUrl ? (
                        <a
                          href={selectedApp.portfolioUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-brand-primary hover:underline"
                        >
                          Portfolio <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                      {selectedApp.linkedinUrl ? (
                        <a
                          href={selectedApp.linkedinUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-brand-primary hover:underline"
                        >
                          LinkedIn <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <h3 className="text-sm font-semibold text-text-main">Qualifications</h3>
                      {selectedApp.qualifications.length === 0 ? (
                        <p className="mt-1 text-xs text-text-secondary">None listed</p>
                      ) : (
                        <ul className="mt-2 space-y-1.5 text-xs text-text-secondary">
                          {selectedApp.qualifications.map((q, i) => (
                            <li key={`${q.title}-${i}`}>
                              <span className="font-medium text-text-main">{q.title}</span> —{" "}
                              {q.institution} ({q.year})
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-text-main">Experience</h3>
                      {selectedApp.experience.length === 0 ? (
                        <p className="mt-1 text-xs text-text-secondary">None listed</p>
                      ) : (
                        <ul className="mt-2 space-y-1.5 text-xs text-text-secondary">
                          {selectedApp.experience.map((exp, i) => (
                            <li key={`${exp.role}-${i}`}>
                              <span className="font-medium text-text-main">{exp.role}</span> at{" "}
                              {exp.organization} ({exp.startYear}–{exp.endYear ?? "Present"})
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-text-main">Verification Documents</h3>
                    {selectedApp.documents.length === 0 ? (
                      <p className="mt-1 text-xs text-text-secondary">No documents uploaded.</p>
                    ) : (
                      <ul className="mt-2 divide-y divide-border-subtle rounded-xl border border-border-subtle">
                        {selectedApp.documents.map((doc) => (
                          <li
                            key={doc.documentId}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                              <span className="font-medium text-text-main">{doc.originalName}</span>
                              <span className="text-text-secondary">
                                ({doc.documentType.replace("_", " ")})
                              </span>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                void handleDownloadDocument(
                                  selectedApp.id,
                                  doc.documentId,
                                  doc.originalName,
                                )
                              }
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              Inspect
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {selectedApp.status === "submitted" ||
                  selectedApp.status === "under_review" ||
                  selectedApp.status === "changes_requested" ? (
                    <div className="space-y-4 border-t border-border-subtle pt-4">
                      <Textarea
                        label="Reviewer Decision Notes"
                        rows={3}
                        placeholder="Add verification notes or feedback (required for Request Changes / Reject)..."
                        value={reviewNotes}
                        onChange={(e) => setReviewNotes(e.target.value)}
                      />
                      <div className="flex flex-wrap items-center gap-2.5">
                        {selectedApp.status === "submitted" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isSubmittingReview}
                            onClick={() => void handleReviewAction("start_review")}
                          >
                            Start Review
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isSubmittingReview}
                          onClick={() => void handleReviewAction("approve")}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Approve Application
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isSubmittingReview}
                          onClick={() => void handleReviewAction("request_changes")}
                        >
                          Request Changes
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isSubmittingReview}
                          onClick={() => void handleReviewAction("reject")}
                        >
                          <XCircle className="h-4 w-4 text-red-600" aria-hidden="true" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-surface-bg p-3 text-xs text-text-secondary">
                      <ShieldCheck className="mr-1.5 inline h-4 w-4 text-teal-600" />
                      Application decision finalized ({selectedApp.status}).
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-sm text-text-secondary">
                    Select an application from the left queue to inspect credentials and make a
                    decision.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </Container>
    </div>
  );
}
