# SkillSphere — Teacher Guide (Educator Studio & Workflow)

> On SkillSphere, **every user uses one unified account**. You do not create a separate "teacher account"—you start as a verified learner, submit an educator application, and once approved by an Admin, your account gains **Teacher Studio** tools while keeping all your personal courses and certificates intact.

---

## 1. Applying to Become a Teacher (`/teach` & `/teach/apply`)

### Step-by-Step Onboarding & Approval Process

1. **Verify Your Email First (Hard Gate):**
   - If your account email is not verified (`isEmailVerified === false`), `/teach/apply` shows an amber lock alert with a **Resend Verification Email** button (`POST /api/v1/auth/resend-verification`). You cannot save drafts, upload documents, or submit until email verification is complete.
2. **Fill Out the Educator Application (`/teach/apply`):**
   - **1. Teaching Profile:** `Professional Headline`, `Educator Bio & Teaching Philosophy`, `Areas of Expertise (comma-separated)`, `Years of Experience` (0–60), `Teaching Languages`, optional `Portfolio Website` and `LinkedIn URL`.
   - **2. Academic Qualifications:** Click **+ Add Qualification** to add `{ Degree / Credential, Institution, Year }` rows (or remove rows).
   - **3. Teaching & Industry Experience:** Click **+ Add Experience** to add `{ Role, Organization, Start Year, End Year, Summary }` rows.
   - Click **Save Draft** → validates with `upsertTeacherApplicationSchema` and saves via `PUT /api/v1/teacher-applications/me` into MongoDB `teacherApplications` + `auditLogs`.
3. **Upload Verification Credentials (Unlocked once a draft is saved):**
   - Select `Document Type` (`degree`, `id_proof`, `certificate`, `cv`, `other`).
   - Pick a **PDF, PNG, or JPEG** file (`<= 5 MB`, up to 5 files total) and click **Upload File** (`POST /api/v1/teacher-applications/me/documents`).
   - **Security Check:** The backend reads actual file bytes (**magic-byte verification**) to prevent disguised files, saves them privately on local server disk (`apps/api/storage/teacher-documents`), and supports authenticated **Download** or **Remove** (`DELETE .../documents/:documentId`).
4. **Submit for Admin Review:**
   - Once at least 1 document is uploaded, click **Submit Application for Review** (`POST /api/v1/teacher-applications/me/submit`).
   - Status becomes `submitted` (and `users.teacherStatus` becomes `"pending"`), locking the form while an Admin reviews.
5. **Possible Admin Decisions (Shown in Reviewer Feedback + Timeline):**
   - **Approved:** Unlocks `/teacher/dashboard` (`capabilities.teacher = true`), creates your public profile in `teacherProfiles`, and swaps your navbar CTA to **Teacher Studio**.
   - **Changes Requested:** Re-opens the form so you can read `Reviewer Feedback`, edit fields/documents, and re-submit.
   - **Rejected:** Keeps teaching locked and records the reason in `decisionHistory`.

---

## 2. Inside the Teacher Dashboard (`/teacher/dashboard`)

Once approved (`ProtectedRoute requiredCapability="teacher"`), opening **Teacher Studio** gives you four main cards:

1. **Verified Educator Profile Card:** Displays your approved `displayName`, `headline`, `bio`, `expertiseAreas`, `languages`, and `qualificationsSummary`.
2. **My Courses Studio Card:**
   - **Create New Course** / **New Course** → opens `/teacher/courses/new`.
   - Each course row shows status (`draft`, `pending_review`, `published`, `rejected`, `suspended`), pricing, and 3 actions:
     - **Engagement** → fetches `GET /api/v1/teacher/courses/:courseId/engagement` and opens a modal showing **Enrolled learners**, **Completed learners**, **Avg Progress %**, and **Quiz Pass Rates**.
     - **View Live** _(only when `published`)_ → opens public `/courses/:slug`.
     - **Edit Course** _(when `draft`/`rejected`)_ or **Inspect** _(when locked in review/published)_ → opens `/teacher/courses/:courseId/edit`.
3. **Live Classes Studio Card:**
   - **Schedule Live Session Form:** Enter `Session Title`, `Description`, optional `Linked Course` (enabling `Access Mode`: `public_free` or `enrolled_only`), and `Max Seats` (`1–500`), then click **Schedule Live Session** (`POST /api/v1/teacher/live-sessions`).
     - _Current Limitation:_ The frontend hardcodes start time to **1 hour from now** (`now + 1h`) and duration to **60 minutes**, and has no edit/cancel UI button (even though `PATCH /teacher/live-sessions/:sessionId` exists in the backend).
     - When tied to a course, enrolled learners automatically receive a **Notification**.
   - **Manage Live Sessions:** Shows up to 4 sessions with **Start Live** (`status: "live"`, notifies registered learners and pushes Socket.IO `live:status_changed`), **End Session** (`status: "ended"`), and **Attendance** (opens modal listing `{ fullName, status }` of registered/joined students).
   - **Lobby** link → opens `/live-classes`.
4. **Earnings & Payouts Card:**
   - Displays read-only financial totals (`GET /api/v1/teacher/earnings`): **Gross Sales**, **Net Earnings (80% default)**, **Available Balance**, **Paid Out**, plus **Course Revenue Breakdown** per course.
   - **Current Limitation:** There is **no withdrawal request button or bank/UPI form** for teachers. See Section 5 below.

---

## 3. Creating & Publishing a Course (`/teacher/courses/new` & `/:courseId/edit`)

Courses are editable when new, `draft`, or `rejected`. Once submitted (`pending_review`) or `published`, editing is locked unless moderation changes status.

### Tab 1 — `1. Basic Info`

- Enter `Course Title`, `Course Subtitle`, `Full Course Description`, select `Category` (populated from `GET /categories`), `Difficulty Level` (`all_levels | beginner | intermediate | advanced`), `Language`, `Learning Outcomes` (one per line), `Prerequisites` (one per line), and `Tags` (comma-separated).
- Click **Create Draft** (`POST /api/v1/teacher/courses`, saves to `courses` and redirects to `/edit`) or **Save Course Details** (`PATCH /api/v1/teacher/courses/:courseId`).

### Tab 2 — `2. Pricing`

- Check **Offer this course for Free**, OR uncheck and enter `Course Price Amount` + `Currency` (`INR` or `USD`).
- Click **Save Pricing** (`POST` or `PATCH`). Note: Course pricing cannot be tampered with by students during checkout because checkout always reads your saved course record on the server.

### Tab 3 — `3. Thumbnail` _(available after saving draft)_

- Choose a **PNG, JPEG, or WebP** cover image (`<= 5 MB`) and click **Upload Cover** (`POST /api/v1/teacher/courses/:courseId/thumbnail`).
- Backend verifies image magic bytes, saves locally (`apps/api/storage/course-media`), and automatically serves the thumbnail publicly once the course is `published`.

### Tab 4 — `4. Curriculum` _(available after saving draft)_

- Click **Add Section**, type section titles, reorder sections with **Move section up / down**, or remove sections.
- Inside any section, click **Add Lesson**, choose `Lesson Title`, `Type` (`video`, `article`, `quiz`, or `resource`), `Minutes`, and toggle **Free Preview**.
- Click **Save Curriculum** (`PUT /api/v1/teacher/courses/:courseId/curriculum`) to persist all modules and lessons in MongoDB (`courses`).

### Building Quizzes & Using AI Quiz Generator (`Edit Quiz` Modal)

1. Save your curriculum first so new `quiz` lessons get a server `lessonId`, then click **Edit Quiz** beside any `quiz` lesson (`GET /api/v1/teacher/courses/:courseId/lessons/:lessonId/assessment`).
2. **Option A — AI Draft Generator:** Pick `AI Difficulty` (`beginner | intermediate | advanced`) and `Questions` (`1–10`), then click **Generate Quiz with AI** (`POST /api/v1/teacher/ai/generate-quiz`).
   - _Important AI Note:_ This calls Python FastAPI's **deterministic rule-based quiz generator** (it does **not** currently call OpenAI/Gemini even when an API key is configured). You can edit every generated question, option, answer index, and explanation before saving!
3. **Option B — Manual Editing:** Set `Quiz Title`, `Pass Score (%)` (`1–100`), optional `Max Attempts`, edit questions/options (`2–6` lines), `Correct Option Index` (`0`-based), and `Explanation`, or click **Add Question**. _(Minor gap: There is no delete button on individual questions in the quiz modal.)_
4. Click **Save Quiz** (`PUT /api/v1/teacher/courses/:courseId/lessons/:lessonId/assessment` → saves to `assessments`).

### Submitting for Publication

- Click **Submit Course for Review** (`POST /api/v1/teacher/courses/:courseId/submit`).
- Backend validates curriculum completeness (at least 1 section, 1 lesson, etc.) and sets status to `pending_review`. An Admin then reviews it on `/admin/courses` and publishes or rejects it (with moderation feedback displayed in an alert banner if rejected/suspended).

---

## 4. What Works vs. What Is Missing for Teachers

| Capability                       | Current Teacher Experience                                                           | What Works / What Is Under Development                                                                                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Apply & Credential Upload**    | Full multi-section form + 5 MB PDF/PNG/JPG upload                                    | **Working** (stored on local server disk, not S3)                                                                                                                                     |
| **Course Builder & Cover Image** | Metadata, INR/USD pricing, sections, lessons, cover thumbnail                        | **Working**                                                                                                                                                                           |
| **Lesson Video / PDF Uploads**   | Select `video`/`article`/`resource` type & minutes                                   | **Missing UI & Upload API:** Teachers cannot upload lesson videos, PDFs, or edit lesson descriptions in `CourseEditorPage` (students see a placeholder screen in `CoursePlayerPage`). |
| **Quiz Creation & AI Drafts**    | Manual quiz builder + `Generate Quiz with AI`                                        | **Working** (AI drafts use deterministic rule engine, not live LLM)                                                                                                                   |
| **Student Performance View**     | Per-course **Engagement** modal (enrolled, completed, avg progress, quiz pass rates) | **Working** (no per-student drilldown table yet)                                                                                                                                      |
| **Live Classes**                 | Schedule, `Start Live`, `End Session`, view `Attendance`                             | **Partially Working:** Schedule time (`+1h`) and duration (`60m`) are hardcoded in UI; room links are signed sandbox/custom URLs without embedded LiveKit/Daily/Jitsi video calls.    |
| **Student Messaging & Q&A**      | Reply to course Q&A inside player; DM via `/messages`                                | **Working**                                                                                                                                                                           |
| **Course Announcements**         | Exists in backend (`POST /teacher/courses/:courseId/announcements`)                  | **Missing UI:** No announcement composer button exists on `TeacherDashboardPage`.                                                                                                     |
| **Revenue & Withdrawals**        | View Gross, 80% Net, Available, Paid Out                                             | **Partially Working:** Read-only view; teachers **cannot request withdrawals** or add bank/UPI payout details. Payouts are recorded manually by Admin.                                |
