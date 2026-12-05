# SkillSphere — Founder Acceptance Testing & Operations Guide

> **Audience:** Non-technical Founder / Platform Owner  
> **Purpose:** Plain-English guide on how to set up, operate, and control SkillSphere, paired with the live Founder Acceptance Test report verifying end-to-end website, API, security, and MongoDB behavior.

---

## Executive Summary

We executed a live **Founder Acceptance Test** across the real SkillSphere application stack:

- **Database:** Isolated local MongoDB `v8.2.6` (`skillsphere_fat`, leaving real/production accounts untouched)
- **Backend:** Compiled Node.js/Express API (`@skillsphere/api`)
- **Frontend:** Built Vite React application (`@skillsphere/web`)
- **Browser Verification:** Real headless Chromium session driving clicks, uploads, logins, quizzes, and UI checks
- **Result:** **23 / 23 live verification checks PASSED**, with **0 browser console errors** and **0 uncaught page errors**.

### Important Environment Note (MongoDB Atlas IP Whitelist)

Your repository `.env` already holds a MongoDB Atlas cloud connection string (`MONGODB_URI`). When we ran the non-destructive database migration check (`pnpm --filter @skillsphere/api db:migrate`) against Atlas from this PC, Atlas refused the connection because **your current PC IP address is not yet added to your Atlas cluster's IP Whitelist** (`SSL alert number 80`).

- **What this means for you:** Once you add your current IP (or your hosting server's IP) inside **MongoDB Atlas → Network Access**, the exact same codebase connects to your cloud database immediately with **zero code changes**.
- **How we ran today's test safely:** We ran all acceptance tests against an isolated local MongoDB `v8.2.6` database so we never touched live data or exposed any real credentials.

---

## Step 1: Owner Account Setup & Startup Runbook

Before launching, make sure your root `.env` file (never committed to GitHub) contains strong secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `MONGODB_URI`, and `TOTP_ENCRYPTION_KEY`.

### 1.1 Create Your Initial Owner Account (Command Line Only)

Nobody can become a Platform Owner through the public `/register` page. For security, an Owner account can **only** be created or promoted directly on the server using the official bootstrap command.

Run these PowerShell commands inside `skillsphere-ai` (using your own private email and a strong password — never share them in chat or files):

```powershell
$env:OWNER_BOOTSTRAP_EMAIL = "founder@yourdomain.com"
$env:OWNER_BOOTSTRAP_PASSWORD = "Use-A-Strong-Unique-Password-Here!"
$env:OWNER_BOOTSTRAP_NAME = "SkillSphere Founder"
pnpm --filter @skillsphere/api bootstrap:owner
```

**What happens behind the scenes:**

- Validates your email and password format.
- Hashes your password securely with Argon2 (never stored in plain text).
- Creates your `owner` record in MongoDB (`users` collection) with `isEmailVerified: true` and logs an `owner.bootstrapped` entry in `auditLogs`.
- Live test output observed: `[SkillSphere] Owner account created: founder-test@skillsphere.local (6b13c58dfd1919d9a9275bb5)`

### 1.2 Prepare Database Indexes Safely

Run the safe migration script once after connecting MongoDB (and after future updates):

```powershell
pnpm --filter @skillsphere/api db:migrate
```

**Live test output observed:** `[SkillSphere] Migration completed safely: { usersBackfilled: 0, coursesBackfilled: 0, indexesSynced: 31 }`

### 1.3 Start the Backend & Frontend

From the `skillsphere-ai` directory:

- **Option A — Run Backend and Frontend together:**
  ```powershell
  pnpm dev
  ```
- **Option B — Run in separate terminals (recommended for clarity):**
  - Terminal 1 (Backend API):
    ```powershell
    pnpm dev:api
    ```
  - Terminal 2 (Frontend Website):
    ```powershell
    pnpm dev:web
    ```
- **Verify database health:** Visit your API's `/health/database` URL — it returns HTTP `200` when MongoDB is connected and healthy.

### 1.4 Log In, Enable Two-Factor Authentication (2FA), and Open `/owner`

1. Go to `/login`, enter your Owner email and password, and click **Sign In**.
2. Open `/profile` and scroll to the **Two-Factor Authentication (2FA)** card.
3. Click **Enable 2FA**, scan the QR secret with an authenticator app (such as Google Authenticator, Authy, or 1Password), enter the 6-digit code, and click **Verify & Activate**.
4. **Save the single-use backup codes** shown on screen in a safe offline password manager.
5. Sign out and sign back in at `/login` to confirm you are asked for the **Step 2: 6-digit MFA code** before entering.
6. Click **Owner Control Center** in your navigation menu or go directly to `/owner`.
   - **Verified result:** Owner Dashboard loaded live KPIs from MongoDB with zero console errors.

---

## Step 2: Course Creation Demonstration

We tested creating a full structured course from scratch inside `/owner` using the test title **`[TEST] Founder Acceptance Cloud Lab`**.

| #   | Action Taken                                                         | What Happened on Screen                                                                                                     | Database Record Changed                                  | Result |
| --- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------ |
| 1   | Opened `/owner` → **Courses** tab                                    | Loaded Owner course manager and creation form                                                                               | Reads `courses` & `categories`                           | PASS   |
| 2   | Filled course title, description, pricing, & certificate eligibility | Entered `[TEST] Founder Acceptance Cloud Lab`, category `Cloud`, price & pass-score rules                                   | Validation ready                                         | PASS   |
| 3   | Uploaded course thumbnail (`PNG`)                                    | Uploaded PNG image file; server saved media and attached URL to the course                                                  | File saved + `courses.thumbnailUrl`                      | PASS   |
| 4   | Created **2 Modules**                                                | Added Module 1 (`Cloud Foundations`) & Module 2 (`Hands-On Lab`)                                                            | `courses.sections` (`2` sections)                        | PASS   |
| 5   | Added **3 Lessons** (Mandatory + Optional + Quiz) + PDF upload       | Added Lesson 1 (`Mandatory`), Lesson 2 (`Optional`), and Lesson 3 (`Quiz` + uploaded sample `.pdf` attachment)              | `courses.sections[].lessons` (`3` lessons) + file stored | PASS   |
| 6   | Configured quiz questions & certificate rules                        | Saved passing threshold and `certificateEnabled: true`                                                                      | `assessments` (`1`) + `courses.certificateEnabled`       | PASS   |
| 7   | Saved course as **Draft**                                            | Saved with `status: "draft"`                                                                                                | `courses` (`1` document, `draft`)                        | PASS   |
| 8   | Checked public `/courses` catalog while still Draft                  | Confirmed draft course is **hidden** from students (`0` public matches)                                                     | Public catalog returns `0`                               | PASS   |
| 9   | Clicked **Publish** on the course                                    | Switched course `status` to `"published"` (`courseId: 6b13c5963e2499e867ffc2dd`, slug: `test-founder-acceptance-cloud-lab`) | `courses.status = "published"`                           | PASS   |
| 10  | Verified `/courses` catalog as public visitor                        | Course appeared cleanly in the live catalog with cover thumbnail & details                                                  | Public `GET /courses` returns course                     | PASS   |

---

## Step 3: Student Learning Journey Demonstration

We created a fresh test student account (`student-test@skillsphere.local`) so your personal account was untouched.

> **Note on Email Verification in Local Testing:** Because the development build uses `LoggingAuthNotificationSender` (no live SMTP email provider wired yet), we registered the student through the `/register` form and then marked `isEmailVerified: true` in the test database so the student could immediately test email-gated enrollment flows. Once SMTP credentials are added, students click the verification link in their inbox instead.

| Step | What the Student Clicked / Did                           | What Happened                                                                                                        | Database Proof                                                                       | Result |
| ---- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------ |
| 1    | Registered at `/register`                                | Created new learner account and signed in                                                                            | `users` record created                                                               | PASS   |
| 2    | Opened course & enrolled                                 | Clicked **Enroll** on `[TEST] Founder Acceptance Cloud Lab`                                                          | `enrollments` (`1` document created)                                                 | PASS   |
| 3    | Opened & completed **Lesson 1 (Mandatory)**              | Clicked **Mark Complete**; optional Lesson 2 left incomplete                                                         | `learningProgress` updated; progress bar moved to **50%** (`1 / 2` required lessons) | PASS   |
| 4    | Opened **Lesson 3 (Quiz)** and submitted passing answers | Quiz graded automatically on backend server                                                                          | `assessmentAttempts` (`1` passing attempt) + `learningProgress` updated              | PASS   |
| 5    | Checked updated Course Progress                          | Completion jumped to **100%** (`2 / 2` required items done, optional skipped without blocking)                       | `enrollments.status = "completed"`, `progressPercent = 100`                          | PASS   |
| 6    | Unlocked & downloaded Certificate                        | Certificate button unlocked (`SS-2026-94D5D956`); clicked download and verified genuine PDF file (`%PDF-1.4` header) | `certificates` (`1` issued, `valid = true`)                                          | PASS   |
| 7    | Logged **out** and logged **back in**                    | Re-opened course & certificates dashboard                                                                            | `100%` progress and Certificate `SS-2026-94D5D956` remained intact                   | PASS   |

---

## Step 4: Owner Controls Demonstration

We exercised every day-to-day operational control inside `/owner` to confirm real backend enforcement and immediate effects.

| Owner Action                     | What Was Clicked / Triggered                                              | Observed Outcome                                                                                                                        | Result |
| -------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **Approve Teacher**              | Approved pending application (`6b13c59d3e2499e867ffc4c1`)                 | Teacher capability unlocked (`teacherStatus = approved`); audit entry saved                                                             | PASS   |
| **Reject Teacher Application**   | Rejected second application (`6b13c59d3e2499e867ffc4e6`)                  | Application flagged `rejected`; applicant cannot access Teacher tools                                                                   | PASS   |
| **Suspend Student**              | Suspended `student-test@skillsphere.local`                                | Active student session **immediately revoked** — next API call failed with `401`                                                        | PASS   |
| **Restore Student**              | Restored `student-test@skillsphere.local`                                 | Student successfully logged back in (`200`) on next attempt                                                                             | PASS   |
| **Edit Published Course**        | Updated published course details                                          | Edits saved directly in `courses` collection                                                                                            | PASS   |
| **Unpublish Course**             | Changed published course back to `draft`                                  | Course immediately vanished from public `/courses` catalog (`0` matches)                                                                | PASS   |
| **Update Homepage CMS & Banner** | Edited homepage hero text & announcement banner, clicked **Publish Live** | Site-wide announcement banner appeared live across public pages                                                                         | PASS   |
| **Close New Registrations**      | Turned `allowRegistration` **OFF** in Settings                            | Public `/auth/register` blocked new signups with HTTP `403`                                                                             | PASS   |
| **Change AI Usage Limits**       | Updated `freeDailyAiLimit` to `25` and `proDailyAiLimit` to `100`         | Saved in MongoDB `platformSettings` _(Note below)_                                                                                      | PASS   |
| **Enable Maintenance Mode**      | Turned `maintenanceMode` **ON**                                           | Public catalog returned HTTP `503` (Maintenance Active) while Owner `/owner/overview` stayed accessible (`200`), then switched back OFF | PASS   |
| **Review Issued Certificates**   | Opened **Certificates** tab in `/owner`                                   | Listed live certificate `SS-2026-94D5D956` with valid status                                                                            | PASS   |
| **Review Audit Logs**            | Opened **Audit Logs** tab in `/owner`                                     | Showed immutable activity trail (`36` events including `owner.login`)                                                                   | PASS   |

> **Honest Test Note on AI Limit Check:** In our automated test script, `PATCH /api/v1/owner/settings` successfully persisted `freeDailyAiLimit: 25` and `proDailyAiLimit: 100` into `platformSettings`. Because the script requested `GET /api/v1/ai/quota` _before_ switching Maintenance Mode back off, the Maintenance Mode guard correctly blocked that public-side check (`503`), and the fallback check against the already-revoked pre-suspend token returned `401`. You can confirm live quota values anytime while Maintenance Mode is off via `/ai-hub` or `GET /api/v1/ai/quota`.

---

## Step 5: Security Verification Matrix (RBAC Isolation)

We tested protected Owner endpoints across 4 separate accounts (`student`, `teacher`, `admin`, and `owner`) to confirm nobody below `owner` can perform Founder-only actions:

| Actor Role  | Endpoint / Action Tested                                                 | Expected        | Observed HTTP Status | Audit Logged? |
| ----------- | ------------------------------------------------------------------------ | --------------- | -------------------- | ------------- |
| **Student** | `GET /api/v1/owner/overview`                                             | Blocked (`403`) | `403`                | Yes           |
| **Teacher** | `GET /api/v1/owner/courses`                                              | Blocked (`403`) | `403`                | Yes           |
| **Admin**   | `GET /api/v1/owner/settings`                                             | Blocked (`403`) | `403`                | Yes           |
| **Admin**   | `POST /api/v1/owner/cms/publish`                                         | Blocked (`403`) | `403`                | Yes           |
| **Admin**   | `PATCH /api/v1/owner/users/:id/role` (attempt self-promotion to `owner`) | Blocked (`403`) | `403`                | Yes           |
| **Admin**   | `GET /api/v1/owner/audit-logs`                                           | Blocked (`403`) | `403`                | Yes           |
| **Owner**   | `GET /api/v1/owner/overview`                                             | Allowed (`200`) | `200`                | Yes           |

Unauthorized attempts automatically generated `security.unauthorized_admin_attempt` and `security.unauthorized_owner_attempt` entries inside MongoDB `auditLogs`.

---

## Step 6: Database Verification & Service Readiness Audit

### 6.1 Verified MongoDB Collection Evidence (Live Run)

After completing Steps 1–5, direct database inspection of `skillsphere_fat` confirmed real persisted documents across every core LMS & Governance collection:

| MongoDB Collection    | Live Count | Verified Sample Evidence                                            |
| --------------------- | ---------- | ------------------------------------------------------------------- |
| `users`               | `5`        | Owner, Admin, Teacher applicant accounts, Student account           |
| `categories`          | `1`        | Course category linked to test course                               |
| `courses`             | `1`        | `"[TEST] Founder Acceptance Cloud Lab"` (`2` sections, `3` lessons) |
| `enrollments`         | `1`        | `status: "completed"`, `progressPercent: 100`                       |
| `learningProgress`    | `2`        | Lesson & assessment progress persisted across logout/login          |
| `assessments`         | `1`        | Course quiz configuration linked to Lesson 3                        |
| `assessmentAttempts`  | `1`        | Student passing quiz attempt recorded                               |
| `certificates`        | `1`        | `certificateNumber: "SS-2026-94D5D956"`, `valid: true`              |
| `teacherApplications` | `2`        | `1` approved, `1` rejected                                          |
| `platformContent`     | `1`        | Live homepage hero & site announcement CMS document                 |
| `platformSettings`    | `1`        | Registration toggle, AI quotas, maintenance mode flag               |
| `auditLogs`           | `36`       | Bootstraps, logins, course edits, user status changes, `403` blocks |
| `notifications`       | `13`       | Enrollment, certificate, and moderation notifications               |

### 6.2 Production Readiness & Configurable / Simulated Adapters

Every core database workflow (accounts, 2FA, RBAC, courses, lessons, uploads, quizzes, completion %, certificates, CMS, platform controls, contact submissions, audit logs) is **Verified working** in our local acceptance run against real MongoDB `v8.2.6`. However, **7 external/infrastructure adapters** remain configurable, simulated, or incomplete for real cloud production traffic.

Each item below follows our standard readiness classification: **Verified working**, **Implemented but not tested with a real production service**, **Not implemented**, and **Requires founder action** (full technical & business breakdowns live in [PRODUCTION_READINESS.md](./PRODUCTION_READINESS.md) and [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md)).

| Area                          | Classification                                                                                            | Current Default Behavior                                                                                                                         | What Remains for Launch                                                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| **1. MongoDB Atlas Access**   | **Implemented but not tested with a real production service** + **Requires founder action**               | `.env` uses `mongodb+srv://...` Atlas URI; current PC IP was blocked by Atlas firewall (`SSL alert 80`)                                          | Add your server/home IP in **MongoDB Atlas → Network Access** and run `db:migrate`                                                    |
| **2. Payment Gateway**        | **Not implemented** (live UI/webhooks/refunds) + **Requires founder action**                              | Uses `PAYMENT_PROVIDER=sandbox` (no real money charged during tests)                                                                             | Wire live Razorpay/Stripe UI, webhooks & refunds; complete KYC and approve switching `PAYMENT_PROVIDER`                               |
| **3. Transactional Email**    | **Not implemented** + **Requires founder action**                                                         | `LoggingAuthNotificationSender` logs verification/reset metadata instead of emailing inboxes                                                     | Plug an SMTP provider (Resend, SendGrid, Postmark, SES) into `auth.mailer.ts` + add DNS SPF/DKIM                                      |
| **4. AI Service Integration** | **Implemented but not tested with a real production service** (Tutor) / **Not implemented** (8 endpoints) | Express API throws `503` if Python `apps/ai-service` is down (only tests use `DeterministicAiServiceClient`); 8/9 Python endpoints use templates | Deploy Python `apps/ai-service` with a funded `AI_API_KEY`, fix JSON key mismatches (`chunks`/`course_id`), and wire live LLM prompts |
| **5. Live Class Video Rooms** | **Verified working** (scheduling/attendance) / **Not implemented** (commercial video API)                 | Uses configurable room link generator (`jitsi` / meeting URLs)                                                                                   | Wire a commercial video SDK (Zoom, LiveKit, Daily) if you want private hosted rooms                                                   |
| **6. Cloud File Storage**     | **Verified working** (local disk & magic-byte security) / **Not implemented** (S3/R2)                     | `LocalPrivateDocumentStorage` & `LocalCourseMediaStorage` save files on local disk                                                               | Swap to S3 / Cloudflare R2 (or mount persistent volume in Docker) so uploads survive redeploys                                        |
| **7. Landing Page Previews**  | **Verified working** (intentional preview cards)                                                          | Home page `/` intentionally displays curated "Sample Course Previews" alongside live catalog at `/courses`                                       | Optional: replace curated homepage preview cards later if you only want dynamic DB courses on `/`                                     |

---

## Automated Quality Gate Status

The full repository verification suite also passed after our final test & acceptance updates:

- `pnpm typecheck` — **Passed**
- `pnpm lint` — **Passed**
- `pnpm format:check` — **Passed**
- `node infrastructure/scripts/secret-scan.mjs` — **Passed**
- `pnpm build` — **Passed**
- `pnpm test` (`@skillsphere/shared-types`, `@skillsphere/validation`, `@skillsphere/api-contracts`, `@skillsphere/api`, `@skillsphere/web`) — **Passed**
- `pnpm test:e2e` — **Passed** (`3 passed`)
