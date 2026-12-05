# SkillSphere — Student Guide (Complete Learner Journey)

> This guide explains everything a student can do on SkillSphere from signing up to receiving certificates, using AI tools, attending live classes, and managing billing—based strictly on the current platform code.

---

## 1. Account Setup & Security

### Creating an Account (`/register`)

1. Click **Sign Up Free** in the top navigation bar (or go to `/register`).
2. Enter:
   - **Full name** (2–100 characters)
   - **Email address** (valid email)
   - **Password** (8–128 characters, must contain uppercase, lowercase, number, and symbol; click the eye icon to peek)
3. Click **Create Account**.
4. **What happens behind the scenes:**
   - Backend (`POST /api/v1/auth/register`) validates inputs, checks that the email isn't already registered, hashes the password, creates a user in MongoDB (`users` collection) with `capabilities.learner = true` and `subscriptionTier = "free"`, creates a verification token in `authTokens`, and logs you straight into `/dashboard`.
   - **Important Current Limitation:** No real email sender (SMTP/SendGrid) is connected yet—the verification email only logs metadata on the server console (`LoggingAuthNotificationSender`). Because of this, you remain `"Email verification pending"` until verified using a token passed to `/verify-email?token=...` (useful in development/testing, needs real SMTP before public launch).

### Logging In & Resetting Passwords (`/login`, `/forgot-password`, `/reset-password`)

- On `/login`, enter your email and password and click **Sign In** (`POST /api/v1/auth/login`). A session is created in `sessions`, a secure refresh cookie is saved, and you land on `/dashboard` (or the page you originally tried to visit via `ProtectedRoute`, except note that guest links from Course Details `/courses/:slug` currently send you to `/dashboard` after login).
- Clicking **Forgot password?** goes to `/forgot-password`, where entering your email calls `POST /api/v1/auth/forgot-password` to create a reset token. On `/reset-password`, pasting the token + a strong new password calls `POST /api/v1/auth/reset-password`, updates your password, and signs out all existing sessions.

---

## 2. Discovering & Enrolling in Courses

### Exploring, Searching & Filtering Courses (`/courses`)

1. Open **Courses** from the navbar.
2. Use any combination of controls:
   - **Search courses** (`Title, topic, or tag...`): Immediately queries `GET /api/v1/courses?q=...` on every keystroke.
   - **Category pills** (`All Categories` plus database categories like `AI & Machine Learning`).
   - **Level** (`All Levels`, `Beginner`, `Intermediate`, `Advanced`, `All Levels Tag`).
   - **Language** (`All Languages`, `English`, `Hindi`, `Spanish`, `French`).
   - **Pricing** (`All Prices`, `Free Only`, `Paid Courses`).
   - **Sort by** (`Newest`, `Most Popular`, `Highest Rated`, `Price: Low to High`, `Price: High to Low`).
3. Click **View Details** on any course card to open `/courses/:slug`. Click **Reset Filters** anytime to clear all filters.

### Viewing Course Details (`/courses/:slug`)

- Displays category, difficulty, language, instructor headline, learning outcomes, prerequisites, expandable curriculum modules, and verified student reviews.
- **What happens when you click `Free Preview` on a marked lesson?**
  - **Honest Note:** On the Course Details page, clicking `Free Preview` currently shows an informational banner (`"Free preview metadata unlocked..."`) instead of playing a video or opening reading content. To study lessons interactively, enroll first and enter the Course Player.

### Enrolling in a Free Course vs. Buying a Paid Course

- **Free Course:** Click **Enroll for Free** → calls `POST /api/v1/courses/:courseId/enroll` → creates an active record in MongoDB `enrollments` and navigates immediately to `/learn/:courseSlug`.
- **Paid Course:** Click **Buy Course & Enroll** → opens the **Checkout Modal**, which calls `POST /api/v1/payments/checkout` to compute the authoritative price from the server database and create an order + invoice number (`INV-YYYY-...`).
  - Because billing currently runs in **Sandbox Mode**, the modal gives you two simulation buttons: **Approve Sandbox Payment** and **Simulate Failed Payment**.
  - Clicking **Approve Sandbox Payment** calls `POST /api/v1/payments/verify`, verifies an HMAC-SHA256 cryptographic signature on the backend, marks the payment `paid` in `payments`, grants active course enrollment in `enrollments`, and opens `/learn/:courseSlug`.

---

## 3. Studying Lessons, Tracking Progress & Taking Quizzes (`/learn/:courseSlug`)

### Accessing & Completing Lessons

1. From `/dashboard`, click **Resume Course** or **Continue** on any active course to open the Course Player (`/learn/:courseSlug`).
2. Use the left **Curriculum Sidebar** (or **Previous** / **Next** footer buttons) to move between modules and lessons.
3. **Important Current Reality for Video & Reading Lessons:**
   - The player currently displays a styled **lesson stage placeholder card** showing the lesson title and `"Resume position: Xs"` (for video) or `"Lesson reading & downloadable resource stage"`—there is **no embedded `<video>` player or downloadable attachment links yet**.
   - **How tracking still works accurately:**
     - Clicking **Save Timestamp (+30s)** sends `PATCH /api/v1/learning/courses/:courseId/lessons/:lessonId/progress` with `+30s` watched time and updates your resume position in `learningProgress`.
     - Clicking **Mark Complete & Continue** saves lesson completion on the server, recalculates your overall course percentage inside `enrollments`, advances to the next lesson, and—if all lessons and required quizzes are now done—automatically generates a certificate!

### Taking Quizzes, Submitting Answers & Clearing Mistakes

1. Select a quiz lesson (fetched via `GET /learning/courses/:courseId/lessons/:lessonId/assessment`).
2. Choose radio options for every question and click **Submit Quiz Answers** (`POST .../assessment/attempts`).
3. **What the server does:**
   - Checks max attempts (`maxAttempts`, if set), grades every answer on the server (`scorePercent` vs `passingScorePercent`), saves the attempt in `assessmentAttempts`, marks the quiz lesson completed if passed, and issues a certificate if 100% of course requirements are complete!
   - Immediately shows **Score %**, **Passed / Not Passed**, per-question correctness, the correct option number, and any instructor explanation.
4. **AI Quiz Help inside the Quiz:**
   - **Get Hint**: Calls `POST /api/v1/ai/assessments/assist` (`mode: "hint"`). Returns a study hint _without revealing the answer_.
   - **Explain My Mistake** _(appears on wrong answers after grading)_: Calls `POST /api/v1/ai/assessments/assist` (`mode: "explain_mistake"`). _(Note: passes `attemptId: null` from the frontend and runs deterministic rule-based explanations in `apps/ai-service`.)_

### Course-Scoped AI Drawer & Q&A Discussions

- **Ask SkillSphere** button (top bar of Course Player): Opens a right-side AI Tutor drawer scoped to the current `courseId` and `lessonId`. Type a question and click **Ask** (`POST /api/v1/ai/tutor/chat`).
- **Q&A Discussions** button: Opens the course discussion drawer (`GET/POST /courses/:courseId/discussions`). Students can post new questions (`Question or Topic Title` + `Details`), post replies (`Reply`), click **Report** on inappropriate threads (`POST /community/reports` with preset text), and see new questions/replies arrive live via **Socket.IO**.

---

## 4. Using the AI Learning Hub (`/ai-hub`)

At the top of `/ai-hub`, a **Daily AI Quota** meter tracks live consumption (`GET /api/v1/ai/quota`):

- **Free Starter Tier:** `10` requests/day (`15,000` tokens/day), `120` requests/month.
- **Learner Pro Tier:** `60` requests/day (`120,000` tokens/day), `1,200` requests/month.

_(Important transparency note: Only **AI Tutor** calls an external OpenAI-compatible AI model when configured; the other 4 AI Hub tabs currently use built-in deterministic Python rule logic in `apps/ai-service`. See [AI_AND_PAYMENT_GUIDE.md](./AI_AND_PAYMENT_GUIDE.md).)_

### Realistic Example 1: AI Personal Tutor (`AI Tutor` tab)

- **What it does:** Answers conceptual, debugging, or study questions.
- **How a student uses it:**
  1. Student opens `/ai-hub` → `AI Tutor` tab (staying on default tab).
  2. Types `"How do TypeScript union types help prevent API bugs?"` into `Ask AI Tutor`.
  3. Clicks **Send** (`POST /api/v1/ai/tutor/chat`).
  4. The backend validates quota & character limit (`1,200` Free / `2,000` Pro), forwards the prompt to FastAPI, logs the interaction in `aiInteractions`, and returns the explanation (with lesson citations if asked from inside a course) plus updated quota count.
  5. _Limitation:_ Leaving or refreshing `/ai-hub` clears the Tutor chat history because Tutor messages are kept in temporary browser state.

### Realistic Example 2: Personalized Learning Paths (`Learning Roadmap` tab)

- **What it does:** Creates a structured week-by-week milestone plan saved in your account (`learningPlans` collection).
- **How a student uses it:**
  1. Clicks **Learning Roadmap**, enters Goal (`"Build production APIs"`), Target Role (`"Backend Engineer"`), Current Level (`beginner`), Weekly Hours (`8`).
  2. Clicks **Generate Personalized Roadmap** (`POST /api/v1/ai/roadmaps`).
  3. The generated multi-week roadmap appears in `Your Saved Roadmaps` (persisted via `GET /api/v1/ai/roadmaps/me`).
  4. _Limitation:_ Roadmaps are read-only once generated (no step-completion checkboxes or delete button), and because of an `id` vs `course_id` field mismatch over HTTP, recommended course links inside the roadmap stay empty.

### Realistic Example 3: Topic Explainer (`Topic Explainer` tab)

- **What it does:** Explains any concept at **Beginner**, **Intermediate**, or **Advanced** level with takeaways, examples, and next steps.
- **How a student uses it:** Types `"REST API Idempotency"`, clicks **Explain Topic** (`POST /api/v1/ai/topics/explain`), then clicks **Intermediate** or **Advanced** to immediately re-run at a deeper level. Repeated identical requests hit the 30-minute server cache (`cached: true`) and do **not** consume your quota!

### Realistic Example 4: Learning Analytics & Weak Topics (`Skill Gap & Insights` tab)

- **What it does:** Summarizes active courses, completed courses, average progress, readiness score %, current strengths, priority gaps (weak areas), and recommended next actions.
- **How a student uses it:** Clicks **Skill Gap & Insights** (auto-loads `GET /api/v1/ai/insights`), optionally changes `Target Career Role`, and clicks **Refresh Insights**. _(Note: When uncached, this calls 2 internal AI endpoints—Skill Gap + Progress Insights—and counts as 2 quota requests; cached for 10 minutes.)_

### Realistic Example 5: Course Recommendations (`Recommendations` tab)

- **What it does:** Suggests published courses with a match score and reason, plus **Inspect Course** buttons (`/courses/:slug`).
- **How a student uses it:** Opens **Recommendations** (`GET /api/v1/ai/recommendations`, cached 15 minutes). _(Note: Over HTTP, a `course_id` vs `id` mismatch in FastAPI currently causes published courses to be skipped in rule matching—see [AI_AND_PAYMENT_GUIDE.md](./AI_AND_PAYMENT_GUIDE.md).)_

---

## 5. Live Classes, Direct Messages, Reviews & Notifications

### Attending Live Classes (`/live-classes`)

1. Open **Live** in the navbar. Filter by **All Sessions**, **Open Free Sessions**, **My Courses** (sessions tied to your enrolled courses), or **My Registrations**.
2. Click **Reserve Seat** (`POST /api/v1/live-sessions/:id/register`). To give up a seat, click **Cancel Seat**.
3. When ready to attend, click **Join Live Room** (`POST /api/v1/live-sessions/:id/join`).
   - Backend records your attendance (`registered` → `joined`) and generates a signed room link (`Open Live Room`).
   - **Important Limitation:** There is no embedded video call inside SkillSphere; clicking `Open Live Room` opens an external URL (`https://meet.skillsphere.local/rooms/...` in sandbox mode) in a new browser tab.

### Direct Messaging (`/messages`)

1. Click **Message Instructor** on a Course Details page to open a thread (`POST /api/v1/conversations`).
2. On `/messages`, select any thread on the left (automatically marks unread messages read via `PATCH /conversations/:id/read`), type in **Message**, and click **Send** (`POST /conversations/:id/messages`).
3. New incoming messages arrive instantly over Socket.IO (`message:new`).
4. _Limitation:_ You cannot search for other students or start a brand-new conversation from inside `/messages`—threads can only be opened via URL params like `?recipient=...&courseId=...`.

### Verified Reviews & Notifications

- **Course Reviews:** Only students actively enrolled in a course see the review form on `/courses/:slug`. Submitting saves/updates one verified review per student (`reviews` collection) and updates course star averages.
- **Notifications Bell (Desktop Navbar):** Alerts you in real time (`notification:new`) when a live class is scheduled/starts, a course announcement posts, or new activity occurs.

---

## 6. Certificates, Profile & Billing

### Earning, Viewing & Verifying Certificates

1. When your backend course progress hits 100% and all required quizzes are passed, SkillSphere automatically creates a record in MongoDB `certificates` with a unique ID like `SS-2026-AABB1122`.
2. View certificates anytime on `/dashboard` (**Completed** or **Certificates** tabs) or click **View & Print Certificate** in the completion modal.
3. Anyone can verify a certificate publicly at `/verify` or `/certificates/:certificateNumber` (`GET /api/v1/certificates/verify/:number`), showing learner name, course title, instructor, issue date, and validity badge.
4. Click **Print Certificate** (`window.print()`) to print or save via your browser's `"Save as PDF"` print dialog—there is currently **no direct backend PDF download button**.

### Managing Profile & Sessions (`/profile`)

- **Profile Information:** Update `Full name`, `Headline`, `Bio`, `Timezone`, `Preferred language`, and `Avatar URL` → **Save Profile** (`PATCH /api/v1/users/me`). _(Note: `Avatar URL` only accepts a pasted web URL; there is no file upload button or image preview.)_
- **Change Password:** Enter current + new strong password → **Update Password** (`POST /api/v1/users/me/change-password`), automatically revoking other sessions.
- **Active Sessions:** View active device/IP sessions and click the trash button on a session (`DELETE /api/v1/auth/sessions/:id`) or **Sign Out All** (`POST /api/v1/auth/logout-all`).

### Viewing Billing, Receipts & Subscriptions (`/billing`)

- **Current Plan Card:** Shows `Active` / `Cancelled` Pro status and renewal date (`GET /subscriptions/me`), with a **Cancel at Period End** / **Resume Auto-Renewal** toggle (`POST /subscriptions/me/cancel`), or **Upgrade to Pro** → `/pricing`.
- **Payment History:** Lists every paid/failed/refunded order (`GET /payments/me`). Click **View Invoice** (`GET /payments/me/:id/invoice`) to open a receipt modal (`Print Receipt` calls `window.print()`). There is no self-serve refund button; refunds must be issued by an Admin.
