import { useCallback, useEffect, useRef, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import type {
  TeacherApplicationDto,
  TeacherApplicationStatus,
  VerificationDocumentType,
} from "@skillsphere/shared-types";
import { upsertTeacherApplicationSchema } from "@skillsphere/validation";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileUp,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import { resendVerificationEmail } from "@/services/authService";
import {
  deleteVerificationDocument,
  downloadApplicationDocument,
  getMyTeacherApplication,
  submitMyTeacherApplication,
  uploadVerificationDocument,
  upsertMyTeacherApplication,
} from "@/services/teacherService";
import { useAuthStore } from "@/store/authStore";

interface FormValues {
  headline: string;
  bio: string;
  expertiseText: string;
  languagesText: string;
  yearsOfExperience: number;
  qualifications: { title: string; institution: string; year: number }[];
  experience: {
    role: string;
    organization: string;
    startYear: number;
    endYear: string;
    description: string;
  }[];
  portfolioUrl: string;
  linkedinUrl: string;
}

const STATUS_META: Record<
  TeacherApplicationStatus,
  { label: string; tone: "neutral" | "blue" | "amber" | "teal" | "violet"; description: string }
> = {
  draft: {
    label: "Draft",
    tone: "neutral",
    description:
      "Complete your teaching profile, add credentials, and upload verification documents.",
  },
  submitted: {
    label: "Submitted",
    tone: "blue",
    description: "Your application is queued for our academic review team. Editing is locked.",
  },
  under_review: {
    label: "Under Review",
    tone: "violet",
    description: "An administrator is actively reviewing your application and documents.",
  },
  changes_requested: {
    label: "Changes Requested",
    tone: "amber",
    description: "Review the feedback notes below, update your application, and resubmit.",
  },
  approved: {
    label: "Approved",
    tone: "teal",
    description:
      "Congratulations! Your educator capability is active alongside your learner access.",
  },
  rejected: {
    label: "Rejected",
    tone: "neutral",
    description: "This application was declined. Review the decision notes below for details.",
  },
};

function parseCsvList(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function toFormValues(app: TeacherApplicationDto | null): FormValues {
  if (!app) {
    return {
      headline: "",
      bio: "",
      expertiseText: "",
      languagesText: "English",
      yearsOfExperience: 1,
      qualifications: [{ title: "", institution: "", year: new Date().getFullYear() - 2 }],
      experience: [],
      portfolioUrl: "",
      linkedinUrl: "",
    };
  }

  return {
    headline: app.headline,
    bio: app.bio,
    expertiseText: app.expertiseAreas.join(", "),
    languagesText: app.languages.join(", "),
    yearsOfExperience: app.yearsOfExperience,
    qualifications: app.qualifications.map((q) => ({
      title: q.title,
      institution: q.institution,
      year: q.year,
    })),
    experience: app.experience.map((e) => ({
      role: e.role,
      organization: e.organization,
      startYear: e.startYear,
      endYear: e.endYear === null ? "" : String(e.endYear),
      description: e.description,
    })),
    portfolioUrl: app.portfolioUrl ?? "",
    linkedinUrl: app.linkedinUrl ?? "",
  };
}

export function TeacherApplicationPage() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const [application, setApplication] = useState<TeacherApplicationDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [docType, setDocType] = useState<VerificationDocumentType>("degree");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);

  const form = useForm<FormValues>({
    defaultValues: toFormValues(null),
  });

  const qualificationsArray = useFieldArray({
    control: form.control,
    name: "qualifications",
  });

  const experienceArray = useFieldArray({
    control: form.control,
    name: "experience",
  });

  const loadApplication = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const payload = await getMyTeacherApplication();
      setApplication(payload.application);
      form.reset(toFormValues(payload.application));
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Unable to load your teacher application.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [form]);

  useEffect(() => {
    void loadApplication();
  }, [loadApplication]);

  if (!user) {
    return null;
  }

  const status: TeacherApplicationStatus | null = application?.status ?? null;
  const isEditable =
    user.isEmailVerified && (!status || status === "draft" || status === "changes_requested");

  const handleResendVerification = async () => {
    setIsResending(true);
    setResendMessage(null);
    try {
      const message = await resendVerificationEmail({ email: user.email });
      setResendMessage(message);
    } catch (error) {
      setResendMessage(
        error instanceof ApiClientError
          ? error.message
          : "Could not resend verification email right now.",
      );
    } finally {
      setIsResending(false);
    }
  };

  const handleSaveDraft = async (values: FormValues) => {
    setNotice(null);
    setActionError(null);

    const payload = {
      headline: values.headline.trim(),
      bio: values.bio.trim(),
      expertiseAreas: parseCsvList(values.expertiseText),
      languages: parseCsvList(values.languagesText),
      yearsOfExperience: Number(values.yearsOfExperience),
      qualifications: values.qualifications
        .filter((q) => q.title.trim() || q.institution.trim())
        .map((q) => ({
          title: q.title.trim(),
          institution: q.institution.trim(),
          year: Number(q.year),
        })),
      experience: values.experience
        .filter((e) => e.role.trim() || e.organization.trim())
        .map((e) => ({
          role: e.role.trim(),
          organization: e.organization.trim(),
          startYear: Number(e.startYear),
          endYear: e.endYear.trim() ? Number(e.endYear) : null,
          description: e.description.trim(),
        })),
      portfolioUrl: values.portfolioUrl.trim() || null,
      linkedinUrl: values.linkedinUrl.trim() || null,
    };

    const parsed = upsertTeacherApplicationSchema.safeParse(payload);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "headline") form.setError("headline", { message: issue.message });
        else if (key === "bio") form.setError("bio", { message: issue.message });
        else if (key === "expertiseAreas")
          form.setError("expertiseText", { message: issue.message });
        else if (key === "languages") form.setError("languagesText", { message: issue.message });
        else if (key === "yearsOfExperience")
          form.setError("yearsOfExperience", { message: issue.message });
        else if (key === "portfolioUrl") form.setError("portfolioUrl", { message: issue.message });
        else if (key === "linkedinUrl") form.setError("linkedinUrl", { message: issue.message });
      }
      setActionError(parsed.error.issues[0]?.message ?? "Please review the highlighted fields.");
      return;
    }

    setIsSaving(true);
    try {
      const saved = await upsertMyTeacherApplication(parsed.data);
      setApplication(saved);
      form.reset(toFormValues(saved));
      setNotice("Application draft saved. You can now attach verification documents and submit.");
    } catch (error) {
      setActionError(
        error instanceof ApiClientError ? error.message : "Failed to save teacher application.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleUploadDocument = async () => {
    if (!selectedFile) {
      setActionError("Select a PDF, PNG, or JPEG verification document first.");
      return;
    }
    setNotice(null);
    setActionError(null);
    setIsUploading(true);

    try {
      const updated = await uploadVerificationDocument(selectedFile, docType);
      setApplication(updated);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setNotice(`Uploaded "${selectedFile.name}" securely.`);
    } catch (error) {
      setActionError(
        error instanceof ApiClientError ? error.message : "Failed to upload verification document.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = async (documentId: string) => {
    setNotice(null);
    setActionError(null);
    try {
      const updated = await deleteVerificationDocument(documentId);
      setApplication(updated);
      setNotice("Verification document removed.");
    } catch (error) {
      setActionError(
        error instanceof ApiClientError ? error.message : "Could not delete verification document.",
      );
    }
  };

  const handleDownloadDocument = async (documentId: string, originalName: string) => {
    if (!application) return;
    setActionError(null);
    try {
      const blob = await downloadApplicationDocument(application.id, documentId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setActionError("Unable to download document.");
    }
  };

  const handleSubmitApplication = async () => {
    setNotice(null);
    setActionError(null);
    setIsSubmitting(true);
    try {
      const submitted = await submitMyTeacherApplication();
      setApplication(submitted);
      form.reset(toFormValues(submitted));
      setUser({
        ...user,
        teacherStatus: "pending",
      });
      setNotice("Application submitted for administrative review.");
    } catch (error) {
      setActionError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to submit your application right now.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusMeta = status ? STATUS_META[status] : null;

  return (
    <div className="bg-surface-bg py-10 sm:py-14">
      <PageMeta
        title="Apply to Teach"
        description="Submit your educator profile and verification credentials to teach on SkillSphere."
      />
      <Container className="max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeading
            eyebrow="Educator Onboarding"
            title="Apply to Teach on SkillSphere"
            description="Keep your learner account intact while unlocking verified educator access once reviewed by our team."
          />
          <LinkButton to="/dashboard" variant="outline" size="sm">
            Back to Dashboard
          </LinkButton>
        </div>

        {!user.isEmailVerified ? (
          <div
            role="alert"
            className="mt-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <p className="font-semibold">Email Verification Required</p>
                <p className="mt-1 text-xs text-amber-900">
                  Verify <span className="font-medium">{user.email}</span> before creating or
                  submitting a teacher application.
                </p>
                {resendMessage ? (
                  <p className="mt-1 text-xs font-medium text-amber-800">{resendMessage}</p>
                ) : null}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleResendVerification}
              disabled={isResending}
            >
              {isResending ? "Sending..." : "Resend Verification Email"}
            </Button>
          </div>
        ) : null}

        {isLoading ? (
          <Card className="mt-6">
            <CardContent>
              <p className="text-sm text-text-secondary">Loading your application workspace...</p>
            </CardContent>
          </Card>
        ) : loadError ? (
          <Card className="mt-6">
            <CardContent className="flex items-center justify-between gap-4">
              <p className="text-sm text-red-600">{loadError}</p>
              <Button variant="outline" size="sm" onClick={() => void loadApplication()}>
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="mt-6 space-y-6">
            {statusMeta ? (
              <Card>
                <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                        Application Status
                      </span>
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                    </div>
                    <p className="mt-2 text-sm text-text-secondary">{statusMeta.description}</p>
                  </div>
                  {status === "approved" || user.capabilities.teacher ? (
                    <LinkButton to="/teacher/dashboard" variant="primary" size="sm">
                      <Award className="h-4 w-4" aria-hidden="true" />
                      Open Teacher Dashboard
                    </LinkButton>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            {application?.reviewNotes &&
            (status === "changes_requested" || status === "rejected" || status === "approved") ? (
              <div
                role="status"
                className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-surface-card p-5 text-sm shadow-xs"
              >
                {status === "approved" ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                )}
                <div>
                  <p className="font-semibold text-text-main">Reviewer Feedback</p>
                  <p className="mt-1 whitespace-pre-line text-text-secondary">
                    {application.reviewNotes}
                  </p>
                </div>
              </div>
            ) : null}

            {notice ? (
              <div
                role="status"
                className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
              >
                {notice}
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

            <form onSubmit={form.handleSubmit(handleSaveDraft)} className="space-y-6">
              <Card>
                <CardContent className="space-y-5">
                  <h2 className="text-lg font-bold text-text-main">1. Teaching Profile</h2>

                  <Input
                    label="Professional Headline"
                    placeholder="e.g., Principal Distributed Systems Engineer & Cloud Educator"
                    required
                    disabled={!isEditable}
                    error={form.formState.errors.headline?.message}
                    {...form.register("headline")}
                  />

                  <Textarea
                    label="Educator Bio & Teaching Philosophy"
                    rows={4}
                    placeholder="Share your teaching background, subject mastery, and how you help learners succeed..."
                    required
                    disabled={!isEditable}
                    error={form.formState.errors.bio?.message}
                    {...form.register("bio")}
                  />

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <Input
                        label="Areas of Expertise (comma-separated)"
                        placeholder="TypeScript, Distributed Systems, React"
                        required
                        disabled={!isEditable}
                        error={form.formState.errors.expertiseText?.message}
                        {...form.register("expertiseText")}
                      />
                    </div>
                    <Input
                      label="Years of Experience"
                      type="number"
                      min={0}
                      max={60}
                      required
                      disabled={!isEditable}
                      error={form.formState.errors.yearsOfExperience?.message}
                      {...form.register("yearsOfExperience")}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <Input
                      label="Teaching Languages (comma-separated)"
                      placeholder="English, Hindi"
                      required
                      disabled={!isEditable}
                      error={form.formState.errors.languagesText?.message}
                      {...form.register("languagesText")}
                    />
                    <Input
                      label="Portfolio Website (optional)"
                      type="url"
                      placeholder="https://yourportfolio.dev"
                      disabled={!isEditable}
                      error={form.formState.errors.portfolioUrl?.message}
                      {...form.register("portfolioUrl")}
                    />
                    <Input
                      label="LinkedIn URL (optional)"
                      type="url"
                      placeholder="https://linkedin.com/in/username"
                      disabled={!isEditable}
                      error={form.formState.errors.linkedinUrl?.message}
                      {...form.register("linkedinUrl")}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-text-main">
                        2. Academic Qualifications
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Provide degrees, certifications, or formal credentials.
                      </p>
                    </div>
                    {isEditable ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          qualificationsArray.append({
                            title: "",
                            institution: "",
                            year: new Date().getFullYear(),
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add Qualification
                      </Button>
                    ) : null}
                  </div>

                  {qualificationsArray.fields.length === 0 ? (
                    <p className="text-sm text-text-secondary">No qualifications added yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {qualificationsArray.fields.map((field, index) => (
                        <div
                          key={field.id}
                          className="grid gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4 sm:grid-cols-7"
                        >
                          <div className="sm:col-span-3">
                            <Input
                              label="Degree / Credential"
                              placeholder="M.S. in Computer Science"
                              disabled={!isEditable}
                              {...form.register(`qualifications.${index}.title`)}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Input
                              label="Institution"
                              placeholder="Stanford University"
                              disabled={!isEditable}
                              {...form.register(`qualifications.${index}.institution`)}
                            />
                          </div>
                          <div className="flex items-end gap-2 sm:col-span-2">
                            <div className="flex-1">
                              <Input
                                label="Year"
                                type="number"
                                min={1950}
                                max={new Date().getFullYear() + 1}
                                disabled={!isEditable}
                                {...form.register(`qualifications.${index}.year`)}
                              />
                            </div>
                            {isEditable ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label="Remove qualification"
                                onClick={() => qualificationsArray.remove(index)}
                              >
                                <Trash2 className="h-4 w-4 text-red-600" aria-hidden="true" />
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-text-main">
                        3. Teaching & Industry Experience
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Highlight courses taught, workshops, or mentorship roles.
                      </p>
                    </div>
                    {isEditable ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          experienceArray.append({
                            role: "",
                            organization: "",
                            startYear: new Date().getFullYear() - 2,
                            endYear: "",
                            description: "",
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add Experience
                      </Button>
                    ) : null}
                  </div>

                  {experienceArray.fields.length === 0 ? (
                    <p className="text-sm text-text-secondary">
                      No teaching experience entries added yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {experienceArray.fields.map((field, index) => (
                        <div
                          key={field.id}
                          className="space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4"
                        >
                          <div className="grid gap-3 sm:grid-cols-4">
                            <Input
                              label="Role"
                              placeholder="Senior Technical Instructor"
                              disabled={!isEditable}
                              {...form.register(`experience.${index}.role`)}
                            />
                            <Input
                              label="Organization"
                              placeholder="CloudCraft Academy"
                              disabled={!isEditable}
                              {...form.register(`experience.${index}.organization`)}
                            />
                            <Input
                              label="Start Year"
                              type="number"
                              disabled={!isEditable}
                              {...form.register(`experience.${index}.startYear`)}
                            />
                            <div className="flex items-end gap-2">
                              <div className="flex-1">
                                <Input
                                  label="End Year"
                                  type="number"
                                  placeholder="Present"
                                  disabled={!isEditable}
                                  {...form.register(`experience.${index}.endYear`)}
                                />
                              </div>
                              {isEditable ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label="Remove experience"
                                  onClick={() => experienceArray.remove(index)}
                                >
                                  <Trash2 className="h-4 w-4 text-red-600" aria-hidden="true" />
                                </Button>
                              ) : null}
                            </div>
                          </div>
                          <Textarea
                            label="Summary (optional)"
                            rows={2}
                            disabled={!isEditable}
                            {...form.register(`experience.${index}.description`)}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {isEditable ? (
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <Button type="submit" variant="outline" disabled={isSaving}>
                    {isSaving ? "Saving Draft..." : "Save Draft"}
                  </Button>
                </div>
              ) : null}
            </form>

            <Card>
              <CardContent className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-text-main">
                    4. Verification Documents (Private & Encrypted Access)
                  </h2>
                  <p className="mt-1 text-xs text-text-secondary">
                    Upload PDF, PNG, or JPEG files (up to 5 MB each, maximum 5 files). Stored
                    outside public web directories and accessible only to you and review
                    administrators.
                  </p>
                </div>

                {!application ? (
                  <p className="rounded-xl border border-dashed border-border-subtle bg-surface-bg px-4 py-3 text-sm text-text-secondary">
                    Save your application draft above first to unlock document uploads.
                  </p>
                ) : (
                  <>
                    {isEditable ? (
                      <div className="grid gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4 sm:grid-cols-4 sm:items-end">
                        <Select
                          label="Document Type"
                          value={docType}
                          onChange={(e) => setDocType(e.target.value as VerificationDocumentType)}
                        >
                          <option value="degree">Academic Degree</option>
                          <option value="id_proof">Government ID Proof</option>
                          <option value="certificate">Teaching Certificate</option>
                          <option value="cv">Curriculum Vitae (CV)</option>
                          <option value="other">Other Credential</option>
                        </Select>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor="verification-file-input"
                            className="mb-1.5 block text-sm font-medium text-text-main"
                          >
                            Select Document (.pdf, .png, .jpg)
                          </label>
                          <input
                            ref={fileInputRef}
                            id="verification-file-input"
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                            className="block w-full rounded-lg border border-border-subtle bg-surface-card px-3 py-2 text-xs text-text-main file:mr-3 file:rounded-md file:border-0 file:bg-brand-primary/10 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-brand-primary"
                          />
                        </div>

                        <Button
                          type="button"
                          variant="secondary"
                          onClick={handleUploadDocument}
                          disabled={isUploading || !selectedFile}
                        >
                          <FileUp className="h-4 w-4" aria-hidden="true" />
                          {isUploading ? "Uploading..." : "Upload File"}
                        </Button>
                      </div>
                    ) : null}

                    {application.documents.length === 0 ? (
                      <p className="text-sm text-text-secondary">
                        No verification documents uploaded yet. Upload at least one document before
                        submitting.
                      </p>
                    ) : (
                      <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-card">
                        {application.documents.map((doc) => (
                          <li
                            key={doc.documentId}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                          >
                            <div className="flex items-center gap-3">
                              <FileCheck2
                                className="h-4 w-4 shrink-0 text-brand-primary"
                                aria-hidden="true"
                              />
                              <div>
                                <p className="font-medium text-text-main">{doc.originalName}</p>
                                <p className="text-xs text-text-secondary">
                                  {doc.documentType.replace("_", " ")} •{" "}
                                  {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  void handleDownloadDocument(doc.documentId, doc.originalName)
                                }
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                Download
                              </Button>
                              {isEditable ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Remove ${doc.originalName}`}
                                  onClick={() => void handleDeleteDocument(doc.documentId)}
                                >
                                  <Trash2 className="h-4 w-4 text-red-600" aria-hidden="true" />
                                </Button>
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}

                {isEditable && application ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
                    <p className="text-xs text-text-secondary">
                      Once submitted, your application is locked while administrators verify your
                      credentials.
                    </p>
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => void handleSubmitApplication()}
                      disabled={isSubmitting || application.documents.length === 0}
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      {isSubmitting ? "Submitting..." : "Submit Application for Review"}
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {application && application.decisionHistory.length > 0 ? (
              <Card>
                <CardContent className="space-y-3">
                  <h2 className="flex items-center gap-2 text-base font-bold text-text-main">
                    <Clock className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                    Application Timeline
                  </h2>
                  <ol className="space-y-2 text-xs">
                    {application.decisionHistory.map((item, idx) => (
                      <li
                        key={`${item.createdAt}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-bg px-3 py-2"
                      >
                        <div>
                          <span className="font-semibold capitalize text-text-main">
                            {item.action.replace("_", " ")}
                          </span>
                          {item.note ? (
                            <span className="ml-2 text-text-secondary">— {item.note}</span>
                          ) : null}
                        </div>
                        <span className="text-text-secondary">
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ol>
                </CardContent>
              </Card>
            ) : null}
          </div>
        )}
      </Container>
    </div>
  );
}
