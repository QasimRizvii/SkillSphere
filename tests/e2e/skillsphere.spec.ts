import { expect, type Page, test } from "@playwright/test";

const API_ORIGIN = "http://127.0.0.1:4010";

async function registerAndVerifyUser(
  page: Page,
  input: { fullName: string; email: string; password: string },
) {
  await page.goto("/register");
  await page.getByLabel(/Full name/i).fill(input.fullName);
  await page.getByLabel(/Email address/i).fill(input.email);
  await page.getByLabel(/^Password/i).fill(input.password);
  await page.getByRole("button", { name: /Create Account/i }).click();

  await expect(page).toHaveURL(/\/dashboard/);

  // Fetch recorded verification token from E2E notifier and verify through the real UI route
  const tokenRes = await page.request.get(
    `${API_ORIGIN}/__e2e__/verification-token?email=${encodeURIComponent(input.email)}`,
  );
  expect(tokenRes.ok()).toBe(true);
  const { token } = (await tokenRes.json()) as { token: string };

  await page.goto(`/verify-email?token=${encodeURIComponent(token)}`);
  await expect(page.getByText(/Email Verified|verified successfully/i)).toBeVisible();
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel(/Email address/i).fill(email);
  await page.getByLabel(/^Password/i).fill(password);
  await page.getByRole("button", { name: /Sign In/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

async function signOut(page: Page) {
  const signOutBtn = page.getByRole("button", { name: /Sign out/i }).first();
  if (await signOutBtn.isVisible().catch(() => false)) {
    await signOutBtn.click();
  } else {
    await page.request.post(`${API_ORIGIN}/api/v1/auth/logout`);
    await page.goto("/");
  }
}

test.describe("SkillSphere M9 End-to-End Critical User Journeys", () => {
  test("1. Public catalog, pricing display, legal/policy pages, and API readiness probe", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: /Learn skills\. Build your future\./i }),
    ).toBeVisible();

    await expect(page.getByRole("banner").getByRole("link", { name: /^Log In$/i })).toBeVisible();
    await expect(
      page.getByRole("banner").getByRole("link", { name: /^Sign Up Free$/i }),
    ).toBeVisible();

    const footerBg = await page
      .getByRole("contentinfo")
      .evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(footerBg).toBe("rgb(11, 11, 11)");

    const publicRoutes = ["/", "/how-it-works", "/teach", "/pricing", "/about", "/faq", "/contact"];
    for (const route of publicRoutes) {
      await page.goto(route);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasOverflow).toBe(false);
    }

    await page.goto("/courses");
    await expect(page.getByRole("heading", { name: /Explore.*Courses/i })).toBeVisible();

    await page.goto("/pricing");
    await expect(page.getByText(/₹99/i).first()).toBeVisible();
    await expect(page.getByText(/Learner Pro/i).first()).toBeVisible();

    // Verify responsive mobile layout (390x844) & hamburger drawer
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.getByRole("button", { name: /Open navigation menu/i }).click();
    await expect(page.getByRole("navigation", { name: /Mobile navigation/i })).toBeVisible();
    await page.getByRole("button", { name: /Close navigation menu/i }).click();
    await page.setViewportSize({ width: 1280, height: 720 });

    const legalRoutes = [
      { path: "/terms", heading: /Terms of Service/i },
      { path: "/privacy", heading: /Privacy Policy/i },
      { path: "/refund-policy", heading: /Refund & Cancellation Policy/i },
      { path: "/teacher-agreement", heading: /Instructor Terms & Revenue Share Policy/i },
      { path: "/copyright-policy", heading: /Copyright & DMCA/i },
      { path: "/institutional", heading: /Empower entire campuses and cohorts/i },
    ];

    for (const route of legalRoutes) {
      await page.goto(route.path);
      await expect(page.getByRole("heading", { name: route.heading })).toBeVisible();
    }

    const healthRes = await page.request.get(`${API_ORIGIN}/api/v1/health`);
    expect(healthRes.status()).toBe(200);
    const readyRes = await page.request.get(`${API_ORIGIN}/api/v1/health/ready`);
    // In-memory E2E server has no Mongoose connection, so readiness honestly reports 503 database unavailable
    expect([200, 503]).toContain(readyRes.status());

    expect(pageErrors).toEqual([]);
  });

  test("2. Registration, login, and protected route enforcement", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    await registerAndVerifyUser(page, {
      fullName: "E2E Guest Learner",
      email: "e2e.auth@skillsphere.local",
      password: "StrongPassword1!",
    });

    await page.goto("/admin/billing");
    await expect(page.getByRole("heading", { name: /Access Restricted/i })).toBeVisible();

    await signOut(page);
    await signIn(page, "e2e.auth@skillsphere.local", "StrongPassword1!");
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: /Welcome, E2E Guest Learner/i })).toBeVisible();
  });

  test("3 & 4. Full educator + admin moderation + free LMS/quiz/certificate + AI Hub + Live Classes + paid sandbox checkout", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const teacherEmail = "e2e.teacher@skillsphere.local";
    const learnerEmail = "e2e.learner@skillsphere.local";

    // A. Register & verify future teacher
    await registerAndVerifyUser(page, {
      fullName: "Prof. E2E Educator",
      email: teacherEmail,
      password: "StrongPassword1!",
    });

    // Apply for Teacher capability
    await page.goto("/teach/apply");
    await page
      .getByLabel(/Professional Headline/i)
      .fill("Principal AI Systems Architect & Instructor");
    await page
      .getByLabel(/Educator Bio/i)
      .fill("Building production AI, backend APIs, and distributed learning tools for engineers.");
    await page.getByLabel(/Areas of Expertise/i).fill("TypeScript, RAG, Architecture");
    await page.getByLabel(/Degree \/ Credential/i).fill("M.Tech Computer Science");
    await page.getByLabel(/Institution/i).fill("IIIT Hyderabad");
    await page.getByRole("button", { name: /Save Draft/i }).click();
    await expect(page.getByText(/Application draft saved/i)).toBeVisible();

    await page.locator("#verification-file-input").setInputFiles({
      name: "credentials.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"),
    });
    await page.getByRole("button", { name: /Upload File/i }).click();
    await expect(page.getByText(/Uploaded "credentials\.pdf" securely/i)).toBeVisible();

    await page.getByRole("button", { name: /Submit Application/i }).click();
    await expect(page.getByText(/Submitted/i).first()).toBeVisible();

    // B. Admin signs in and approves teacher application in unified Admin Portal
    await signOut(page);
    await signIn(page, "admin@skillsphere.local", "AdminPass123!");
    await expect(page).toHaveURL(/\/admin/);
    await page.goto("/admin/teacher-applications");
    await expect(page.getByText("Prof. E2E Educator").first()).toBeVisible();
    await page.getByLabel(/Reviewer Note/i).fill("Credentials verified for launch E2E.");
    await page
      .getByRole("button", { name: /^Approve$/i })
      .first()
      .click();
    await expect(page.getByText(/Application approve recorded\./i)).toBeVisible();

    // C. Teacher signs in, creates a FREE course with Video + Quiz AND a PAID course + Live Session
    await signOut(page);
    await signIn(page, teacherEmail, "StrongPassword1!");

    // Free course
    await page.goto("/teacher/courses/new");
    await page.getByLabel(/Course Title/i).fill("E2E TypeScript Foundations");
    await page
      .getByLabel(/Course Subtitle/i)
      .fill("Hands-on full-stack TypeScript fundamentals with automated verification.");
    await page
      .getByLabel(/Full Course Description/i)
      .fill(
        "Complete end-to-end course covering schemas, strict types, REST APIs, and frontend state management.",
      );
    await page.getByRole("button", { name: /Create Draft/i }).click();
    await expect(page.getByText(/Course draft created/i)).toBeVisible();

    // Curriculum with 1 video + 1 quiz (CourseEditorPage starts with 1 section & 1 lesson by default)
    await page.getByRole("tab", { name: /4\. Curriculum/i }).click();
    await page.getByLabel("Lesson Title").first().fill("Intro Video");

    await page
      .getByRole("button", { name: /Add Lesson/i })
      .first()
      .click();
    await page.getByLabel("Lesson Title").nth(1).fill("Final Quiz");
    await page.getByLabel("Type").nth(1).selectOption("quiz");

    await page.getByRole("button", { name: /Save Draft & Curriculum/i }).click();
    await expect(page.getByText(/Course draft and curriculum saved\./i)).toBeVisible();

    // Configure quiz deterministically inside Edit Quiz modal
    await page.getByRole("button", { name: /Edit Quiz/i }).click();
    await page.getByLabel(/Quiz Title/i).fill("Foundations Quiz");
    await page
      .getByLabel(/^Question 1$/i)
      .fill("Which TypeScript compiler option catches null mismatches?");
    await page.getByLabel(/Options \(one per line/i).fill("strictNullChecks\nlooseNulls");
    await page.getByLabel(/Correct Option/i).selectOption("0");
    await page.getByRole("button", { name: /Save Quiz/i }).click();
    await expect(page.getByText(/Lesson quiz assessment saved/i)).toBeVisible();

    await page.getByRole("button", { name: /Submit Course for Review/i }).click();
    await expect(page.getByText(/submitted to administrators/i)).toBeVisible();

    // Paid course for M8 Sandbox Checkout journey
    await page.goto("/teacher/courses/new");
    await page.getByLabel(/Course Title/i).fill("E2E Production Billing Systems");
    await page
      .getByLabel(/Course Subtitle/i)
      .fill("Server-side pricing, HMAC webhooks, and ledgers in practice.");
    await page
      .getByLabel(/Full Course Description/i)
      .fill(
        "Deep dive into idempotent webhook verification, zero-trust checkout flows, and creator revenue sharing.",
      );
    await page.getByRole("button", { name: /Create Draft/i }).click();
    await expect(page.getByText(/Course draft created/i)).toBeVisible();

    await page.getByRole("tab", { name: /2\. Pricing/i }).click();
    await page.getByRole("radio", { name: /Paid Course/i }).click();
    await page.getByLabel(/Course Price Amount/i).fill("499");
    await page.getByRole("button", { name: /^Save Draft$/i }).click();
    await expect(page.getByText(/Course details & pricing saved\./i)).toBeVisible();

    await page.getByRole("tab", { name: /4\. Curriculum/i }).click();
    await page.getByLabel("Lesson Title").first().fill("Zero-Trust Checkout Architecture");
    await page.getByRole("button", { name: /Save Draft & Curriculum/i }).click();
    await expect(page.getByText(/Course draft and curriculum saved\./i)).toBeVisible();
    await page.getByRole("button", { name: /Submit Course for Review/i }).click();
    await expect(page.getByText(/submitted to administrators/i)).toBeVisible();

    // Schedule and start a Live Class from Teacher Dashboard
    await page.goto("/teacher/dashboard");
    await page.getByRole("tab", { name: /Live Classes/i }).click();
    await page.getByLabel(/Session Title/i).fill("E2E Live Architecture Clinic");
    await page.getByLabel(/^Description$/i).fill("Interactive live troubleshooting and Q&A.");
    await page.getByRole("button", { name: /Schedule Live Session/i }).click();
    await expect(page.getByText("E2E Live Architecture Clinic").first()).toBeVisible();
    await page
      .getByRole("button", { name: /Start Live/i })
      .first()
      .click();
    await expect(page.getByRole("button", { name: /End Session/i }).first()).toBeVisible();

    // D. Admin publishes both submitted courses via unified Admin Portal
    await signOut(page);
    await signIn(page, "admin@skillsphere.local", "AdminPass123!");
    await page.goto("/admin/courses");

    for (const courseTitle of ["E2E TypeScript Foundations", "E2E Production Billing Systems"]) {
      await page.getByLabel(/Search Courses/i).fill(courseTitle);
      await page.getByRole("button", { name: /Apply Filter/i }).click();
      await expect(page.getByText(courseTitle).first()).toBeVisible();
      await page
        .getByRole("button", { name: /^Approve$/i })
        .first()
        .click();
      await expect(page.getByText(/Course moderation action "publish" applied\./i)).toBeVisible();
    }

    // E. Learner registers, enrolls in free course, completes lesson + quiz, verifies certificate
    await signOut(page);
    await registerAndVerifyUser(page, {
      fullName: "E2E Active Learner",
      email: learnerEmail,
      password: "StrongPassword1!",
    });

    await page.goto("/courses");
    await page
      .getByRole("link", { name: /E2E TypeScript Foundations/i })
      .first()
      .click();
    await page.getByRole("button", { name: /Enroll for Free/i }).click();

    await expect(page).toHaveURL(/\/learn\//);
    await page.getByRole("button", { name: /Mark Complete & Continue/i }).click();

    // Quiz lesson: select the deterministic correct answer and submit
    await page.getByRole("radio", { name: "strictNullChecks" }).check();
    await page.getByRole("button", { name: /Submit Quiz Answers/i }).click();
    await expect(page.getByText(/Course Completed!/i)).toBeVisible();

    const certText = await page
      .getByText(/SS-\d{4}-[A-Z0-9]+/i)
      .first()
      .innerText();
    const certMatch = certText.match(/SS-\d{4}-[A-Z0-9]+/i);
    expect(certMatch).toBeTruthy();

    await page.goto(`/certificates/${certMatch![0]}`);
    await expect(page.getByText(/Verified Credential/i)).toBeVisible();
    await expect(page.getByText("E2E Active Learner")).toBeVisible();

    // F. AI Hub Tutor & Topic Explainer
    await page.goto("/ai-hub");
    await page.getByLabel(/Ask AI Tutor/i).fill("Explain strict TypeScript schemas");
    await page.getByRole("button", { name: /^Send$/i }).click();
    await expect(
      page.getByText(/Start by clarifying the core goal|1 \/ 10 requests today/i).first(),
    ).toBeVisible();

    await page.getByRole("tab", { name: /Topic Explainer/i }).click();
    await page.getByLabel(/Concept or Topic/i).fill("Webhook Idempotency");
    await page.getByRole("button", { name: /^Explain Topic$/i }).click();
    await expect(page.getByText(/Webhook Idempotency/i).first()).toBeVisible();

    // G. Live Classes registration & join
    await page.goto("/live-classes");
    await expect(page.getByText("E2E Live Architecture Clinic")).toBeVisible();
    await page
      .getByRole("button", { name: /Reserve Seat/i })
      .first()
      .click();
    await page
      .getByRole("button", { name: /Join Live Room/i })
      .first()
      .click();
    await expect(page.getByText(/Attendance recorded/i).first()).toBeVisible();

    // H. Paid Course Sandbox Checkout + Billing Invoice View
    await page.goto("/courses");
    await page
      .getByRole("link", { name: /E2E Production Billing Systems/i })
      .first()
      .click();
    await page.getByRole("button", { name: /Buy Course & Enroll/i }).click();
    await page.getByRole("button", { name: /Approve Sandbox Payment/i }).click();
    await expect(page).toHaveURL(/\/learn\//);

    await page.goto("/billing");
    await expect(page.getByText(/E2E Production Billing Systems/i).first()).toBeVisible();
    await page
      .getByRole("button", { name: /View Invoice/i })
      .first()
      .click();
    await expect(page.getByText(/INV-\d{4}-/i).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
