import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import type {
  AuthNotificationSender,
  AuthTokenDispatchPayload,
  TeacherApplicationStatusNotification,
} from "../modules/auth/auth.mailer.js";
import { InMemoryAuthRepository } from "../modules/auth/auth.repository.js";
import { InMemoryTeacherRepository } from "../modules/teachers/teacher.repository.js";
import { InMemoryDocumentStorage } from "../utils/documentStorage.js";

class CapturingTeacherNotifier implements AuthNotificationSender {
  public verifications: AuthTokenDispatchPayload[] = [];
  public resets: AuthTokenDispatchPayload[] = [];
  public teacherStatuses: TeacherApplicationStatusNotification[] = [];

  public async sendEmailVerification(payload: AuthTokenDispatchPayload): Promise<void> {
    this.verifications.push(payload);
  }

  public async sendPasswordReset(payload: AuthTokenDispatchPayload): Promise<void> {
    this.resets.push(payload);
  }

  public async sendTeacherApplicationStatus(
    payload: TeacherApplicationStatusNotification,
  ): Promise<void> {
    this.teacherStatuses.push(payload);
  }
}

const VALID_PDF_BUFFER = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n%%EOF", "utf8");
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

const validApplicationPayload = {
  headline: "Principal Systems Architect & Educator",
  bio: "Twelve years teaching backend architecture, TypeScript, and resilient distributed systems to global teams.",
  expertiseAreas: ["TypeScript", "Distributed Systems"],
  languages: ["English"],
  yearsOfExperience: 12,
  qualifications: [
    {
      title: "M.Tech in Computer Science",
      institution: "IIT Bombay",
      year: 2016,
    },
  ],
  experience: [
    {
      role: "Lead Technical Instructor",
      organization: "CloudCraft Academy",
      startYear: 2019,
      endYear: 2025,
      description: "Led cohort-based architecture workshops.",
    },
  ],
  portfolioUrl: "https://educator.example.com",
  linkedinUrl: "https://linkedin.com/in/educator-example",
};

function setupHarness() {
  const authRepository = new InMemoryAuthRepository();
  const teacherRepository = new InMemoryTeacherRepository(authRepository);
  const documentStorage = new InMemoryDocumentStorage();
  const notifier = new CapturingTeacherNotifier();

  const app = createApp({
    authRepository,
    teacherRepository,
    documentStorage,
    authNotifier: notifier,
  });

  return { app, authRepository, teacherRepository, documentStorage, notifier };
}

async function registerAndVerifyUser(
  harness: ReturnType<typeof setupHarness>,
  details: { fullName: string; email: string; password?: string },
) {
  const password = details.password ?? "StrongPass123!";
  const registerRes = await request(harness.app).post("/api/v1/auth/register").send({
    fullName: details.fullName,
    email: details.email,
    password,
  });
  expect(registerRes.status).toBe(201);

  const verificationDispatch = harness.notifier.verifications.find(
    (entry) => entry.email === details.email.toLowerCase(),
  );
  expect(verificationDispatch).toBeDefined();

  const verifyRes = await request(harness.app)
    .post("/api/v1/auth/verify-email")
    .send({ token: verificationDispatch!.rawToken });
  expect(verifyRes.status).toBe(200);

  const loginRes = await request(harness.app).post("/api/v1/auth/login").send({
    email: details.email,
    password,
  });
  expect(loginRes.status).toBe(200);

  return {
    userId: registerRes.body.data.user.id as string,
    accessToken: loginRes.body.data.accessToken as string,
  };
}

describe("M3 Teacher Onboarding, Document Verification & Admin Review API", () => {
  it("requires verified email before creating, uploading, or submitting a teacher application", async () => {
    const harness = setupHarness();

    const registerRes = await request(harness.app).post("/api/v1/auth/register").send({
      fullName: "Unverified Learner",
      email: "unverified@example.com",
      password: "StrongPass123!",
    });
    expect(registerRes.status).toBe(201);
    const accessToken = registerRes.body.data.accessToken as string;

    const draftRes = await request(harness.app)
      .put("/api/v1/teacher-applications/me")
      .set("Authorization", `Bearer ${accessToken}`)
      .send(validApplicationPayload);
    expect(draftRes.status).toBe(403);
    expect(draftRes.body.error.code).toBe("EMAIL_NOT_VERIFIED");

    const uploadRes = await request(harness.app)
      .post("/api/v1/teacher-applications/me/documents")
      .set("Authorization", `Bearer ${accessToken}`)
      .field("documentType", "degree")
      .attach("file", VALID_PDF_BUFFER, {
        filename: "degree.pdf",
        contentType: "application/pdf",
      });
    expect(uploadRes.status).toBe(403);
    expect(uploadRes.body.error.code).toBe("EMAIL_NOT_VERIFIED");
  });

  it("enforces strict validation, magic-byte file verification, size caps, max docs, and submission prerequisites", async () => {
    const harness = setupHarness();
    const learner = await registerAndVerifyUser(harness, {
      fullName: "Priya Sharma",
      email: "priya@example.com",
    });

    // Reject extra unexpected properties (.strict()) and bad URLs
    const invalidDraft = await request(harness.app)
      .put("/api/v1/teacher-applications/me")
      .set("Authorization", `Bearer ${learner.accessToken}`)
      .send({
        ...validApplicationPayload,
        status: "approved",
      });
    expect(invalidDraft.status).toBe(400);
    expect(invalidDraft.body.error.code).toBe("VALIDATION_ERROR");

    // Save draft without qualifications/experience to verify submission prerequisite check
    const minimalDraft = await request(harness.app)
      .put("/api/v1/teacher-applications/me")
      .set("Authorization", `Bearer ${learner.accessToken}`)
      .send({
        ...validApplicationPayload,
        qualifications: [],
        experience: [],
      });
    expect(minimalDraft.status).toBe(200);
    expect(minimalDraft.body.data.application.status).toBe("draft");

    const submitIncomplete = await request(harness.app)
      .post("/api/v1/teacher-applications/me/submit")
      .set("Authorization", `Bearer ${learner.accessToken}`)
      .send({});
    expect(submitIncomplete.status).toBe(400);
    expect(submitIncomplete.body.error.code).toBe("INCOMPLETE_APPLICATION");

    // Update draft with full qualifications & experience
    const completeDraft = await request(harness.app)
      .put("/api/v1/teacher-applications/me")
      .set("Authorization", `Bearer ${learner.accessToken}`)
      .send(validApplicationPayload);
    expect(completeDraft.status).toBe(200);

    // Submit without verification documents -> rejected
    const submitNoDocs = await request(harness.app)
      .post("/api/v1/teacher-applications/me/submit")
      .set("Authorization", `Bearer ${learner.accessToken}`)
      .send({});
    expect(submitNoDocs.status).toBe(400);
    expect(submitNoDocs.body.error.code).toBe("DOCUMENT_REQUIRED");

    // Spoofed PDF (plain text bytes) -> rejected by magic-byte inspector
    const spoofedUpload = await request(harness.app)
      .post("/api/v1/teacher-applications/me/documents")
      .set("Authorization", `Bearer ${learner.accessToken}`)
      .field("documentType", "degree")
      .attach("file", Buffer.from("<script>alert(1)</script>", "utf8"), {
        filename: "malicious.pdf",
        contentType: "application/pdf",
      });
    expect(spoofedUpload.status).toBe(400);
    expect(spoofedUpload.body.error.code).toBe("INVALID_FILE_TYPE");

    // Oversized file > 5 MB -> rejected cleanly by Multer error handler
    const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 64, 0x25);
    const oversizedUpload = await request(harness.app)
      .post("/api/v1/teacher-applications/me/documents")
      .set("Authorization", `Bearer ${learner.accessToken}`)
      .field("documentType", "cv")
      .attach("file", oversizedBuffer, {
        filename: "huge.pdf",
        contentType: "application/pdf",
      });
    expect(oversizedUpload.status).toBe(400);
    expect(oversizedUpload.body.error.code).toBe("FILE_TOO_LARGE");

    // Upload 5 valid documents and ensure 6th is rejected
    for (let index = 1; index <= 5; index += 1) {
      const res = await request(harness.app)
        .post("/api/v1/teacher-applications/me/documents")
        .set("Authorization", `Bearer ${learner.accessToken}`)
        .field("documentType", index === 1 ? "degree" : "certificate")
        .attach("file", index % 2 === 0 ? VALID_PNG_BUFFER : VALID_PDF_BUFFER, {
          filename: index % 2 === 0 ? `cert-${index}.png` : `doc-${index}.pdf`,
          contentType: index % 2 === 0 ? "image/png" : "application/pdf",
        });
      expect(res.status).toBe(201);
      expect(res.body.data.application.documents).toHaveLength(index);
    }

    const sixthUpload = await request(harness.app)
      .post("/api/v1/teacher-applications/me/documents")
      .set("Authorization", `Bearer ${learner.accessToken}`)
      .field("documentType", "other")
      .attach("file", VALID_PDF_BUFFER, {
        filename: "extra.pdf",
        contentType: "application/pdf",
      });
    expect(sixthUpload.status).toBe(400);
    expect(sixthUpload.body.error.code).toBe("MAX_DOCUMENTS_EXCEEDED");

    // Delete one document
    const firstDocId = sixthUpload.body?.data?.application?.documents?.[0]?.documentId;
    const meRes = await request(harness.app)
      .get("/api/v1/teacher-applications/me")
      .set("Authorization", `Bearer ${learner.accessToken}`);
    expect(meRes.status).toBe(200);
    const docIdToDelete =
      firstDocId ?? (meRes.body.data.application.documents[4].documentId as string);

    const deleteRes = await request(harness.app)
      .delete(`/api/v1/teacher-applications/me/documents/${docIdToDelete}`)
      .set("Authorization", `Bearer ${learner.accessToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.application.documents).toHaveLength(4);
  });

  it("supports complete submission, IDOR protection, request_changes resubmission, rejection, and final approval granting teacher capability", async () => {
    const harness = setupHarness();

    const applicant = await registerAndVerifyUser(harness, {
      fullName: "Arjun Mehta",
      email: "arjun@example.com",
    });
    const bystander = await registerAndVerifyUser(harness, {
      fullName: "Bystander User",
      email: "bystander@example.com",
    });
    const admin = await registerAndVerifyUser(harness, {
      fullName: "Platform Admin",
      email: "admin@skillsphere.ai",
    });
    harness.authRepository.users.get(admin.userId)!.adminRole = "super_admin";

    // Applicant creates draft and uploads valid PDF
    await request(harness.app)
      .put("/api/v1/teacher-applications/me")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .send(validApplicationPayload);

    const uploadRes = await request(harness.app)
      .post("/api/v1/teacher-applications/me/documents")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .field("documentType", "degree")
      .attach("file", VALID_PDF_BUFFER, {
        filename: "../secret-path/degree.pdf",
        contentType: "application/pdf",
      });
    expect(uploadRes.status).toBe(201);
    const applicationId = uploadRes.body.data.application.id as string;
    const uploadedDoc = uploadRes.body.data.application.documents[0] as {
      documentId: string;
      originalName: string;
    };
    expect(uploadedDoc.originalName).toBe("degree.pdf");

    // Submit application -> capabilities.teacher MUST remain false
    const submitRes = await request(harness.app)
      .post("/api/v1/teacher-applications/me/submit")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .send({});
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.application.status).toBe("submitted");

    const applicantMeAfterSubmit = await request(harness.app)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${applicant.accessToken}`);
    expect(applicantMeAfterSubmit.body.data.user.capabilities).toEqual({
      learner: true,
      teacher: false,
    });
    expect(applicantMeAfterSubmit.body.data.user.teacherStatus).toBe("pending");

    // Editing while submitted is locked
    const lockedEdit = await request(harness.app)
      .put("/api/v1/teacher-applications/me")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .send(validApplicationPayload);
    expect(lockedEdit.status).toBe(409);
    expect(lockedEdit.body.error.code).toBe("APPLICATION_LOCKED");

    // Teacher-only routes strictly blocked prior to approval
    const teacherCheckBefore = await request(harness.app)
      .get("/api/v1/users/teacher-check")
      .set("Authorization", `Bearer ${applicant.accessToken}`);
    expect(teacherCheckBefore.status).toBe(403);

    const teacherProfileBefore = await request(harness.app)
      .get("/api/v1/teachers/me/profile")
      .set("Authorization", `Bearer ${applicant.accessToken}`);
    expect(teacherProfileBefore.status).toBe(403);

    // IDOR Check on document download
    const bystanderDownload = await request(harness.app)
      .get(`/api/v1/teacher-applications/${applicationId}/documents/${uploadedDoc.documentId}`)
      .set("Authorization", `Bearer ${bystander.accessToken}`);
    expect(bystanderDownload.status).toBe(403);

    const ownerDownload = await request(harness.app)
      .get(`/api/v1/teacher-applications/${applicationId}/documents/${uploadedDoc.documentId}`)
      .set("Authorization", `Bearer ${applicant.accessToken}`);
    expect(ownerDownload.status).toBe(200);
    expect(ownerDownload.headers["x-content-type-options"]).toBe("nosniff");

    // Admin isolation: non-admin cannot list or review
    const learnerAdminList = await request(harness.app)
      .get("/api/v1/admin/teacher-applications")
      .set("Authorization", `Bearer ${bystander.accessToken}`);
    expect(learnerAdminList.status).toBe(403);

    // Admin lists and downloads document
    const adminListRes = await request(harness.app)
      .get("/api/v1/admin/teacher-applications?status=submitted&search=systems")
      .set("Authorization", `Bearer ${admin.accessToken}`);
    expect(adminListRes.status).toBe(200);
    expect(adminListRes.body.data.items).toHaveLength(1);
    expect(adminListRes.body.data.items[0].applicantEmail).toBe("arjun@example.com");

    const adminDownload = await request(harness.app)
      .get(`/api/v1/teacher-applications/${applicationId}/documents/${uploadedDoc.documentId}`)
      .set("Authorization", `Bearer ${admin.accessToken}`);
    expect(adminDownload.status).toBe(200);

    // Admin starts review -> under_review
    const startReviewRes = await request(harness.app)
      .post(`/api/v1/admin/teacher-applications/${applicationId}/review`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ action: "start_review", notes: "Assigned for verification" });
    expect(startReviewRes.status).toBe(200);
    expect(startReviewRes.body.data.application.status).toBe("under_review");

    // request_changes requires detailed notes (>=10 chars)
    const shortRequestChanges = await request(harness.app)
      .post(`/api/v1/admin/teacher-applications/${applicationId}/review`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ action: "request_changes", notes: "Short" });
    expect(shortRequestChanges.status).toBe(400);

    const requestChangesRes = await request(harness.app)
      .post(`/api/v1/admin/teacher-applications/${applicationId}/review`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        action: "request_changes",
        notes: "Please clarify your institutional degree year and add a concise summary.",
      });
    expect(requestChangesRes.status).toBe(200);
    expect(requestChangesRes.body.data.application.status).toBe("changes_requested");

    // Applicant edits and resubmits after changes_requested
    const editAfterFeedback = await request(harness.app)
      .put("/api/v1/teacher-applications/me")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .send({
        ...validApplicationPayload,
        headline: "Principal Systems Architect & Cloud Educator (Updated)",
      });
    expect(editAfterFeedback.status).toBe(200);

    const resubmitRes = await request(harness.app)
      .post("/api/v1/teacher-applications/me/submit")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .send({});
    expect(resubmitRes.status).toBe(200);
    expect(resubmitRes.body.data.application.status).toBe("submitted");

    // Admin approves application -> grants teacher capability while keeping learner capability
    const approveRes = await request(harness.app)
      .post(`/api/v1/admin/teacher-applications/${applicationId}/review`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        action: "approve",
        notes: "Credentials and teaching background verified.",
      });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.application.status).toBe("approved");
    expect(approveRes.body.data.teacherProfile).toBeTruthy();
    expect(approveRes.body.data.teacherProfile.isVerifiedEducator).toBe(true);

    // Applicant retains learner access AND now has teacher capability
    const applicantMeApproved = await request(harness.app)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${applicant.accessToken}`);
    expect(applicantMeApproved.status).toBe(200);
    expect(applicantMeApproved.body.data.user.capabilities).toEqual({
      learner: true,
      teacher: true,
    });
    expect(applicantMeApproved.body.data.user.teacherStatus).toBe("approved");

    const teacherCheckAfter = await request(harness.app)
      .get("/api/v1/users/teacher-check")
      .set("Authorization", `Bearer ${applicant.accessToken}`);
    expect(teacherCheckAfter.status).toBe(200);

    const myProfileRes = await request(harness.app)
      .get("/api/v1/teachers/me/profile")
      .set("Authorization", `Bearer ${applicant.accessToken}`);
    expect(myProfileRes.status).toBe(200);
    expect(myProfileRes.body.data.teacherProfile.headline).toContain("Updated");

    const publicProfileRes = await request(harness.app).get(
      `/api/v1/teachers/${applicant.userId}/profile`,
    );
    expect(publicProfileRes.status).toBe(200);
    expect(publicProfileRes.body.data.teacherProfile.displayName).toBe("Arjun Mehta");

    // Audit trail recorded across lifecycle
    expect(harness.teacherRepository.auditLogs.length).toBeGreaterThanOrEqual(6);
    expect(harness.notifier.teacherStatuses.map((n) => n.status)).toEqual([
      "submitted",
      "under_review",
      "changes_requested",
      "submitted",
      "approved",
    ]);
  });

  it("handles application rejection properly without granting teacher capability", async () => {
    const harness = setupHarness();
    const applicant = await registerAndVerifyUser(harness, {
      fullName: "Rejected Applicant",
      email: "rejectee@example.com",
    });
    const admin = await registerAndVerifyUser(harness, {
      fullName: "Super Admin",
      email: "super@skillsphere.ai",
    });
    harness.authRepository.users.get(admin.userId)!.adminRole = "super_admin";

    await request(harness.app)
      .put("/api/v1/teacher-applications/me")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .send(validApplicationPayload);
    const up = await request(harness.app)
      .post("/api/v1/teacher-applications/me/documents")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .field("documentType", "id_proof")
      .attach("file", VALID_PDF_BUFFER, {
        filename: "id.pdf",
        contentType: "application/pdf",
      });
    const appId = up.body.data.application.id as string;
    await request(harness.app)
      .post("/api/v1/teacher-applications/me/submit")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .send({});

    const rejectRes = await request(harness.app)
      .post(`/api/v1/admin/teacher-applications/${appId}/review`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        action: "reject",
        notes: "Submitted identification document was illegible and could not be verified.",
      });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.application.status).toBe("rejected");
    expect(rejectRes.body.data.teacherProfile).toBeNull();

    const applicantMe = await request(harness.app)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${applicant.accessToken}`);
    expect(applicantMe.body.data.user.capabilities).toEqual({
      learner: true,
      teacher: false,
    });
    expect(applicantMe.body.data.user.teacherStatus).toBe("rejected");
  });
});
