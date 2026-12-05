# SkillSphere — Complete Founder Guide (Plain-English Platform Manual)

> **Who this guide is for:** You, the founder of SkillSphere (referred to in internal repository folders as `skillsphere-ai`). This manual explains **every single page, button, form, backend connection, database effect, business rule, and incomplete feature** on your website in plain English—so you can explain the platform confidently to students, teachers, investors, or engineers without guessing.

---

## 1. The Big Picture: How Your Website Works in Everyday Terms

Think of SkillSphere like a modern **school building with three separate rooms**:

1. **The Front Desk & Classrooms (Frontend — `apps/web`)**:
   This is what users see in Chrome or on mobile (`http://localhost:5173` in local dev, or `http://127.0.0.1:5174` in preview). Every page, button, menu, form, and dashboard lives here. By itself, the frontend is just a visual screen—it cannot save data or check passwords alone.
2. **The Main Office & Filing Cabinet (Backend API — `apps/api` + MongoDB Database)**:
   Whenever someone clicks **Sign In**, **Enroll**, **Save Course**, or **Approve Application**, the frontend sends a request (called an **API call**, like handing a form to the office clerk) to your Node/Express server (`http://localhost:4000/api/v1`). That server checks security rules and saves permanent records into **MongoDB** (your digital filing cabinet, organized into folders called **collections** such as `users`, `courses`, `enrollments`, and `payments`).
3. **The Study Assistant Desk (AI Microservice — `apps/ai-service`)**:
   A separate Python server (`http://localhost:8000`) whose job is answering AI questions, creating study roadmaps, explaining topics, and drafting quizzes. Your Main Office (`apps/api`) talks to this assistant securely behind the scenes so secret AI keys never touch a user's browser.

### Key Terms Explained Immediately

- **Sandbox Mode:** A safe practice/testing mode that simulates real behavior (like completing a checkout payment or creating a live video classroom link) **without charging real credit cards or calling paid external services**.
- **Backend / API:** The behind-the-scenes server that enforces rules, calculates prices, checks permissions, and saves data.
- **Database Collection:** A named folder in MongoDB storing one type of record (for example, all user accounts live in `users`).
- **Token (JWT):** A temporary digital pass given to a user after logging in so the website remembers who they are as they click from page to page.
- **Socket.IO (Real-Time Connection):** A live open phone line between the browser and the server so new direct messages, discussion replies, live class status updates, and notifications pop up immediately without refreshing the page.
- **RBAC / Capabilities:** Role rules deciding what an account can do. Every user starts as a **Learner** (`capabilities.learner = true`). Only an **Admin** can unlock **Teacher** powers (`capabilities.teacher = true`) or hold **Admin** powers (`adminRole = "admin"` or `"super_admin"`).

---

## 2. Global Navigation: What Users See on Every Page

### Top Navigation Bar (`Navbar`)

- **When NOT logged in (Guest View):**
  - **SkillSphere** brand link → goes to Home (`/`).
  - **Courses** → `/courses`
  - **How It Works** → `/how-it-works`
  - **For Teachers** → `/teach`
  - **Pricing** → `/pricing`
  - **About** → `/about`
  - **FAQ** → `/faq`
  - **Log In** button → `/login`
  - **Sign Up Free** primary button → `/register`
- **When logged in (Member View):**
  - Replaces the marketing links on desktop with workspace shortcuts: **Courses** (`/courses`), **Dashboard** (`/dashboard`), **AI Hub** (`/ai-hub`), **Live** (`/live-classes`), **Messages** (`/messages`), **Billing** (`/billing`).
  - **Notification Bell icon**: Shows an unread counter badge, updates in real time via Socket.IO, loads the 8 latest notifications when opened (`GET /notifications`), and lets users click **Mark all read** (`PATCH /notifications/read-all`) or click individual notifications (`PATCH /notifications/:id/read`) to jump to the linked page.
  - **Teacher quick button**: Shows **Teach** (`/teach/apply`) for learners, or **Teacher Studio** (`/teacher/dashboard`) once approved as a teacher.
  - **Admin dropdown** _(only visible to `admin` / `super_admin`)_: Opens links to **Teacher Approvals** (`/admin/teacher-applications`), **Course Moderation** (`/admin/courses`), and **Billing & Payouts** (`/admin/billing`).
  - **Profile icon** → `/profile`
  - **Sign Out** button → Calls `POST /auth/logout`, erases the browser login token, and returns to `/login`.
- **Mobile Menu (Hamburger Button `☰` on phones/tablets):**
  - Always shows the public links (`Courses`, `How It Works`, `For Teachers`, `Pricing`, `About`, `FAQ`). If logged in, also adds workspace shortcuts (`Dashboard`, `AI Hub`, `Live Classes`, `Messages`, `Billing`, `Teacher Studio` / `Apply to Teach`, `Admin` links if admin, `Profile`, `Sign Out`).
  - _Gap to note:_ The mobile menu currently does **not** display the Notification Bell icon.

### Black Footer (`Footer`)

Appears at the bottom of every page with a `#0B0B0B` near-black background:

- Brand description + `support@skillsphere-ai.example` (`mailto:` email link) + status pills (`Global AI EdTech Platform`, `Sandbox Billing Active`).
- **4 Columns of Links:**
  1. **Platform:** Course Discovery (`/courses`), How It Works (`/how-it-works`), Live Classes (`/live-classes`), Pricing & Learner Pro (`/pricing`), Institutional Plans (`/institutional`).
  2. **Learning & Teaching:** AI & Machine Learning (`/courses?category=ai-ml`), Software Engineering (`/courses?category=software-engineering`), Product & UI Design (`/courses?category=product-design`), For Teachers (`/teach`), Verify Certificate (`/verify`).
  3. **Company & Support:** About SkillSphere (`/about`), Frequently Asked Questions (`/faq`), Apply to Teach (`/teach/apply`), Contact & Support (`/contact`).
  4. **Legal:** Terms of Service (`/terms`), Privacy Policy (`/privacy`), Refund Policy (`/refund-policy`), Teacher Agreement (`/teacher-agreement`), Copyright & DMCA (`/copyright-policy`).
- **Bottom Legal Bar:** Copyright notice + direct links to Privacy Policy, Terms of Service, Refund Policy, and Support.

---

## 3. Every Frontend Page Explained (All 36 Routes + Fallbacks)

> Below is every route defined in `apps/web/src/routes/AppRouter.tsx`, answering all 10 audit questions from actual source code inspection.

### A. Public & Marketing Pages

#### 1. Home (`/`) — `LandingPage.tsx`

1. **Why it exists:** Introduces SkillSphere, lets visitors preview workspace tools interactively, and routes learners/teachers to Courses, Sign Up, Pricing, and Teach.
2. **Who uses it:** Anyone visiting the website.
3. **Options available:** Hero CTAs (`Explore Courses`, `Start Learning Free`, `How It Works`); **Inside the SkillSphere Workspace** 4-tab switcher (`AI Tutor & Paths`, `Courses & Quizzes`, `Live Classes`, `Certificates`); **How It Works** 4 step cards + `Full Walkthrough`; 12 capability cards + `Try AI Learning Hub`; 8 **Subject Area** cards (`DEMO_CATEGORIES`); 3 **Sample Course Previews** (`DEMO_COURSES`) with **Preview** button (opens `CoursePreviewModal`); Teacher & Institutional overview cards (`Explore Teaching Guide`, `Read Revenue Terms`, `Institutional Overview`, `Request Cohort Quote`); Dark CTA banner (`Create Free Account`, `Compare Pricing`, `Read FAQ`).
4. **What buttons do:** All navigation buttons route internally; **Preview** opens a static syllabus preview modal (`CoursePreviewModal`) with `Close Preview` and `Compare Freemium Plans`; Workspace tabs toggle visible preview details in browser memory.
5. **What happens on click:** Instant page navigation or local modal/tab state update. _(Note: Clicking `Open AI Learning Hub` as a guest sends the user to `/login` because `/ai-hub` requires login.)_
6. **Inputs required:** None.
7. **Result:** Visitor sees curated overview content and navigates into live catalog/signup pages.
8. **Does it work?** Yes, as a marketing showcase.
9. **Connected to backend/DB?** **No.** Category counts (`42 demo courses`, etc.) and the 3 featured sample courses (`4.9 (312)` ratings) come from static files (`src/data/categories.ts`, `src/data/courses.ts`), clearly labeled with a `Sample Catalog Preview` notice banner.
10. **Status:** **Demo / Simulated** (for the static catalog previews) & **Fully Working** (as a marketing/navigation page).

#### 2. Courses (`/courses`) — `CoursesPage.tsx`

1. **Why it exists:** The live marketplace where anyone discovers real published courses stored in MongoDB.
2. **Who uses it:** Public visitors, students, teachers, admins.
3. **Options available:** Search input (`Title, topic, or tag...`), Level dropdown (`All Levels`, `Beginner`, `Intermediate`, `Advanced`, `All Levels Tag`), Language dropdown (`All Languages`, `English`, `Hindi`, `Spanish`, `French`), Pricing dropdown (`All Prices`, `Free Only`, `Paid Courses`), Sort dropdown (`Newest`, `Most Popular`, `Highest Rated`, `Price: Low to High`, `Price: High to Low`), Category pill buttons (`All Categories` + database categories), `Reset Filters`, `View Details` per course card, `Previous` / `Next` pagination.
4. **What buttons do:** Each filter/category/page action updates query state and re-fetches matching published courses; `View Details` opens `/courses/:slug`.
5. **What happens on click:** Triggers `GET /api/v1/courses?...` against MongoDB. _(Minor quirk: typing in the search box fires an API request on every keystroke without a delay, and only `category` is saved back into the browser URL.)_
6. **Inputs required:** Optional search keywords or filter choices.
7. **Result:** Grid of up to 9 published courses per page (or an empty-state message if none are published yet).
8. **Does it work?** Yes.
9. **Connected to backend/DB?** **Yes** (`GET /api/v1/categories` and `GET /api/v1/courses` read `categories` and `courses` where `status = "published"`).
10. **Status:** **Fully Working**.

#### 3. Course Details (`/courses/:slug`) — `CourseDetailPage.tsx`

1. **Why it exists:** Shows a published course's full description, outcomes, prerequisites, syllabus outline, instructor info, learner reviews, and lets users enroll or buy.
2. **Who uses it:** Visitors, prospective buyers, enrolled students.
3. **Options available:** `← Back to Courses`, expandable module accordions, `Free Preview` buttons on marked lessons, primary CTA (`Continue Learning` / `Enroll for Free` / `Sign In to Enroll Free` / `Buy Course & Enroll` / `Sign In to Purchase`), `Message Instructor`, `Report Course Content` (modal), inline `Submit Verified Review` form (for enrolled learners), and `Report review` buttons on reviews.
4. **What buttons do:**
   - **Enroll for Free:** Calls `POST /api/v1/courses/:courseId/enroll` and takes the student into `/learn/:slug`.
   - **Buy Course & Enroll:** Opens `CheckoutModal`, calls `POST /api/v1/payments/checkout` and lets the user click `Approve Sandbox Payment` or `Simulate Failed Payment` (`POST /api/v1/payments/verify`).
   - **Free Preview:** **Caveat!** Clicking `Free Preview` on this page does **not** play a video or open lesson text—it only displays a leftover placeholder text banner saying `"Free preview metadata unlocked for ... Interactive streaming player opens in M5."`
   - **Message Instructor:** Navigates to `/messages?recipient=<teacherId>&courseId=<courseId>`.
   - **Report Course Content:** Opens a modal (`Reason` + `Details` min 10 chars) and submits `POST /api/v1/courses/:courseId/report`.
   - **Submit Verified Review:** Enrolled students pick a 1–5 rating, headline, and comment → `POST /api/v1/courses/:courseId/reviews`.
   - **Report review:** Logged-in users clicking it immediately send `POST /api/v1/community/reports` with hardcoded text (`"Inappropriate review content"`) without a confirmation prompt.
5. **Inputs required:** Rating/comment for review; reason/details for course report; none for free enrollment.
6. **Result:** Enrolls student (free or sandbox paid), posts review, or submits moderation report.
7. **Does it work?** Mostly yes, except `Free Preview` on this page does not play content, and guest `Sign In to Enroll` links do not return the user back to this course after signing in.
8. **Connected to backend/DB?** **Yes** (`courses`, `enrollments`, `payments`, `reviews`, `courseReports`, `communityReports`).
9. **Status:** **Partially Working** (enrollment, reviews, reports, and sandbox checkout work; `Free Preview` is a leftover placeholder banner).

#### 4. How It Works (`/how-it-works`) — `HowItWorksPage.tsx`

1. **Why it exists:** Explains the 4-step workflow separately for students and teachers.
2. **Who uses it:** Prospective users.
3. **Options available:** `For Learners` / `For Teachers & Institutions` tabs, `Browse Live Courses` (`/courses`), `View Pricing` (`/pricing`).
4. **What buttons do:** Tabs switch displayed 4-step cards locally; CTA links navigate.
5. **Inputs required / Backend / Status:** Static informational page. **Fully Working**.

#### 5. Pricing (`/pricing`) — `PricingPage.tsx`

1. **Why it exists:** Explains Starter (`₹0`), Learner Pro (`₹99/mo` annual target or `₹149/mo` monthly), Educator Studio (`₹0` monthly fee, `80/20` revenue split), and Institutional custom plans—and lets logged-in learners upgrade to Pro in sandbox mode or teams request a quote.
2. **Who uses it:** Prospective customers, learners upgrading to Pro, universities/companies requesting quotes.
3. **Options available:** `Monthly` / `Annual (Save 34%)` toggle, `Browse Free Courses` (`/courses?price=free`), `Upgrade to Pro` / `Sign In to Upgrade Pro`, `Apply to Teach` (`/teach`), `Request Institutional Plan` (opens modal), and a capability comparison table.
4. **What buttons do:**
   - **Upgrade to Pro** _(logged in)_: Opens `CheckoutModal` for `pro_annual` or `pro_monthly` in `INR` (`POST /payments/checkout` → `POST /payments/verify`). Approval upgrades `user.subscriptionTier` to `"pro"` in MongoDB and redirects to `/billing`.
   - **Request Institutional Plan:** Opens a modal with `Organization Name`, `Contact Email`, `Seat Count` (min 5), `Notes (optional)`, and `Submit Inquiry` → sends `POST /api/v1/billing/institutional-inquiries` into MongoDB `institutionalInquiries`. _(Note: `contactName` defaults silently to the logged-in user's name or `"Team Coordinator"`.)_
5. **Connected to backend/DB?** **Yes** (`GET /billing/plans`, `payments`, `subscriptions`, `users`, `institutionalInquiries`).
6. **Status:** **Partially Working** (runs in **Sandbox Checkout Mode**, so no real money is collected; also there is no Admin UI yet to view submitted institutional inquiries).

#### 6. Teach (`/teach`), About (`/about`), FAQ (`/faq`), Institutional (`/institutional`), and Legal Pages (`/terms`, `/privacy`, `/refund-policy`, `/teacher-agreement`, `/copyright-policy`)

- **Purpose & Users:** Public informational and legal policy pages.
- **Interactive behavior:**
  - `FaqPage`: Client-side search box (`Search questions…`), 6 category filter pills, expandable accordions, `Reset FAQ Filters`, link to `/contact`. Reads static `FAQ_ITEMS`. **Fully Working (Static)**.
  - `TeachPage`, `AboutPage`, `InstitutionalPage`, `TermsPage`, `PrivacyPage`, `RefundPolicyPage`, `TeacherAgreementPage`, `CopyrightPolicyPage`: Purely static informational pages with navigation buttons. _(Note: On `InstitutionalPage`, clicking `Request Institutional Quote on Pricing` sends users to `/pricing` because the quote form actually lives in `PricingPage.tsx`.)_ **Fully Working (Static)**.

#### 7. Contact (`/contact`) — `ContactPage.tsx`

1. **Why it exists:** Displays `support@skillsphere-ai.example` and provides an inquiry form.
2. **Options & Inputs:** `Full name` (min 2), `Email address`, `Inquiry category` (`General Platform Question`, `Learner Experience`, `Teacher / Instructor Interest`, `Institution / Team Partnership`), `How can we help?` (min 15), and `Validate Inquiry` submit button; plus `Request Institutional Quote` link (`/pricing`).
3. **What happens on submit:** Runs client-side Zod validation only, then swaps to `"Preview Check Passed (Not Sent)"` with a `Reset Preview Form` button.
4. **Backend / DB:** **None.** Does **not** send an email or store anything in MongoDB (this is transparently disclosed on the page via a notice banner).
5. **Status:** **Frontend Only / Demo**.

#### 8. Certificate Verification (`/verify` and `/certificates/:certificateNumber`) — `CertificateVerificationPage.tsx`

1. **Why it exists:** Lets employers, peers, or students verify if a certificate ID (e.g., `SS-2026-AB12CD34`) is authentic.
2. **Options & Inputs:** Certificate Number input + `Verify` button; `Print Certificate` (`window.print()`); `Explore Courses`.
3. **Backend / DB:** Calls `GET /api/v1/certificates/verify/:certificateNumber` reading `certificates` collection.
4. **Status & Gaps:** **Fully Working**, except there is no server-generated PDF download (`Print Certificate` uses browser printing), and submitting an empty box does nothing silently.

#### 9. Utility Pages (`LoadingPage.tsx`, `NotFoundPage.tsx`)

- `LoadingPage`: Shown automatically while pages or login sessions load.
- `NotFoundPage` (`*`): Shown for unknown URLs (`404 · Page Not Found`, with `Back to Home` and `Explore Courses`). **Fully Working**.

---

### B. Account & Authentication Pages

#### 10. Login (`/login`) — `LoginPage.tsx` _(Guests only; logged-in users redirect to `/dashboard`)_

- **Inputs:** `Email address`, `Password` (with Show/Hide toggle).
- **Buttons/Links:** `Sign In`, `Forgot password?` (`/forgot-password`), `Create an account` (`/register`).
- **Backend / DB:** `POST /api/v1/auth/login` → checks `users`, creates `sessions` record, sets HTTP-only refresh cookie, returns JWT access token, redirects to intended page or `/dashboard`. **Fully Working**.

#### 11. Registration (`/register`) — `RegisterPage.tsx` _(Guests only)_

- **Inputs:** `Full name` (2–100 chars), `Email address`, `Password` (8–128 chars, requires uppercase, lowercase, number, and symbol).
- **Buttons/Links:** `Create Account`, `Sign in` (`/login`).
- **Backend / DB:** `POST /api/v1/auth/register` → creates `users` doc (with `capabilities.learner = true`, `isEmailVerified = false`, `subscriptionTier = "free"`), creates verification token in `authTokens`, logs the user in immediately to `/dashboard`.
- **Important Gap:** Because email delivery is log-only (`LoggingAuthNotificationSender`), **no real verification email arrives in the user's inbox** unless an engineer configures an email sender or reads server logs/DB in dev! **Partially Working (Auth works; real email sending not configured)**.

#### 12. Forgot Password (`/forgot-password`), Reset Password (`/reset-password`), Verify Email (`/verify-email`)

- `ForgotPasswordPage`: Takes `Email address`, calls `POST /api/v1/auth/forgot-password` (writes `authTokens`). Links to `/reset-password` and `/login`.
- `ResetPasswordPage`: Takes `Reset token` (auto-filled from `?token=`) and `New password`, calls `POST /api/v1/auth/reset-password` (updates password hash in `users`, clears active `sessions`).
- `VerifyEmailPage`: Auto-submits `?token=` (>=16 chars) or accepts manual token input → `POST /api/v1/auth/verify-email` (`users.isEmailVerified = true`).
- **Backend / DB:** **Yes** (`users`, `authTokens`, `sessions`). **Partially Working** end-to-end only because actual email delivery is currently simulated in logs (`auth.mailer.ts`).

---

### C. Logged-In Student, Learning & Community Pages

_(All buttons, tabs, and gaps are covered in full detail with examples in [STUDENT_GUIDE.md](./STUDENT_GUIDE.md). Summary below:)_

- **Student Dashboard (`/dashboard` — `DashboardPage.tsx`)**: Shows unverified-email `Resend Verification` banner (`POST /auth/resend-verification`), `Resume Course` card, 3 tabs (`In Progress`, `Completed`, `Certificates` backed by `GET /enrollments/me` and `GET /certificates/me`), and role cards (`Open Teacher Dashboard` / `Apply to Teach`, plus Admin link if admin). **Fully Working** (minor gap: silent initial load error handling).
- **Course Player (`/learn/:courseSlug` — `CoursePlayerPage.tsx`)**: Shows curriculum sidebar, lesson stage, `Save Timestamp (+30s)`, `Mark Complete & Continue` (`PATCH /learning/courses/:id/lessons/:id/progress`), Quiz stage (`Submit Quiz Answers` -> `POST .../assessment/attempts`, `Get Hint`, `Explain My Mistake` -> `POST /ai/assessments/assist`), `Ask SkillSphere` slide-over AI Tutor drawer (`POST /ai/tutor/chat`), `Q&A Discussions` drawer with Socket.IO live updates (`GET/POST /courses/:id/discussions`, replies, `Report`), and `Course Completed!` modal.
  - **Major Gap to Know:** Non-quiz video/reading lessons currently display a **dark placeholder card** instead of a real `<video>` player or downloadable files—progress works via the manual `+30s` and `Mark Complete` buttons.
- **AI Learning Hub (`/ai-hub` — `AiHubPage.tsx`)**: 5 tabs (`AI Tutor`, `Learning Roadmap`, `Topic Explainer`, `Skill Gap & Insights`, `Recommendations`) + live Daily AI Quota meter (`GET /ai/quota`).
  - **Major AI Reality Check:** Only `AI Tutor` calls a real LLM when configured; the other 4 student AI tabs currently run **deterministic rule-based Python logic** (`FallbackDeterministicProvider`), and Tutor history disappears on page refresh.
- **Live Classes (`/live-classes` — `LiveClassesPage.tsx`)**: Publicly viewable schedule with `All Sessions`, `Open Free Sessions`, `My Courses`, `My Registrations` tabs (`GET /live-sessions`), plus `Reserve Seat`, `Cancel Seat`, and `Join Live Room` (`POST .../join` marks attendance and opens a signed external room URL). Real-time status updates work via Socket.IO.
  - **Major Gap to Know:** Live classes link out to an external URL (`https://meet.skillsphere.local/rooms/...` in sandbox mode)—there is **no embedded LiveKit/Daily/Jitsi video room or in-call integration** yet.
- **Messages (`/messages` — `MessagesPage.tsx`)**: Real-time 1-on-1 inbox (`GET /conversations`, `GET/POST /conversations/:id/messages`, `PATCH .../read`, Socket.IO `message:send` & `message:new`).
  - **Gap:** Cannot search users or start a brand-new chat from inside `/messages`; new chats must be launched from a course's `Message Instructor` button (`?recipient=...&courseId=...`).
- **Billing & Subscriptions (`/billing` — `BillingPage.tsx`)**: Shows active Free/Pro subscription (`GET /subscriptions/me`), `Cancel at Period End` / `Resume Auto-Renewal` button (`POST /subscriptions/me/cancel`), payment history (`GET /payments/me`), and `View Invoice` modal (`GET /payments/me/:id/invoice`, prints via `window.print()`, no PDF download).
- **Profile & Security (`/profile` — `ProfilePage.tsx`)**: Updates `fullName`, `headline`, `bio`, `timezone`, `preferredLanguage`, and `avatarUrl` (`PATCH /users/me`), changes password (`POST /users/me/change-password`), and manages active device sessions (`GET/DELETE /auth/sessions`, `POST /auth/logout-all`).
  - **Gap:** `avatarUrl` is a plain text URL box—there is **no image file upload** for profile pictures.

---

### D. Teacher & Admin Pages

_(Full deep dives live in [TEACHER_GUIDE.md](./TEACHER_GUIDE.md) and [ADMIN_GUIDE.md](./ADMIN_GUIDE.md). Quick overview:)_

- **Teacher Application (`/teach/apply` — `TeacherApplicationPage.tsx`)**: Email-verified users enter teaching profile, qualifications, experience, upload up to 5 PDF/PNG/JPEG verification files (`<= 5 MB`, stored locally in `apps/api/storage/teacher-documents`), and submit for admin approval. **Fully Working** (local file storage).
- **Teacher Dashboard (`/teacher/dashboard` — `TeacherDashboardPage.tsx`)**: Shows verified profile, course list with `Engagement` modal, `Live Classes Studio` scheduler (`Schedule Live Session` hardcodes `now + 1h`, `60 min`), `Start Live`, `End Session`, `Attendance` modal, and read-only `Earnings & Payouts` (`Gross`, `Net 80%`, `Available`, `Paid Out`).
  - **Gaps:** No teacher withdrawal request UI/API; course announcements API exists in backend only with no UI button.
- **Course Editor (`/teacher/courses/new`, `/teacher/courses/:courseId/edit` — `CourseEditorPage.tsx`)**: 4-tab studio (`1. Basic Info`, `2. Pricing`, `3. Thumbnail` upload, `4. Curriculum` builder + `Quiz Assessment Builder` modal with `Generate Quiz with AI`) + `Submit Course for Review`.
  - **Major Gap:** Teachers **cannot upload lesson videos, PDFs, or lesson descriptions** in `CourseEditorPage`—there is no lesson media upload endpoint yet!
- **Admin Teacher Approvals (`/admin/teacher-applications`)**: Filter, search, inspect/download uploaded credentials, `Start Review`, `Approve Application`, `Request Changes`, `Reject`. **Fully Working**.
- **Admin Course & Community Moderation (`/admin/courses`)**: 4 tabs (`Course Submissions` with `Publish`/`Reject`/`Suspend`/`Restore`, `Categories` create & toggle Active/Inactive, `Reported Content` resolve/dismiss, `Community Reports` hide reviews/discussions/messages or dismiss). **Fully Working**.
- **Admin Billing & Payouts (`/admin/billing`)**: Edit Pro pricing & platform commission (`5%–50%`), inspect transactions, `Issue Refund` (local DB refund + enrollment/subscription cancellation), and `Record Paid Settlement` (manual payout entry). **Partially Working** (no real payment gateway refunds/transfers, and refunds do not invalidate `CertificateModel.isValid`).

---

## 4. How All Users Interact: End-to-End Platform Workflows

### A. Student Journey

```
Register (/register) ──▶ Verify Email (/verify-email) ──▶ Browse / Filter Courses (/courses)
        │                                                            │
        ▼                                                            ▼
Course Details (/courses/:slug) ──▶ Free Enroll OR Sandbox Checkout ─▶ Course Player (/learn/:slug)
                                                                             │
        ┌────────────────────────────────────────────────────────────────────┘
        ▼
Complete Lessons & Pass Server-Graded Quizzes ──▶ Auto-Issued Certificate ──▶ Public Verify (/verify)
```

### B. Teacher Journey

```
Learner Account ──▶ Verify Email ──▶ Teacher Application + Docs (/teach/apply)
                                                   │
                                      [Admin Approves Application]
                                                   ▼
Teacher Studio (/teacher/dashboard) ──▶ Create Course + Thumbnail + Curriculum + Quizzes (/teacher/courses/new)
                                                   │
                                      [Submit for Review & Admin Publishes]
                                                   ▼
Students Enroll / Purchase (80% Net Teacher Share) ──▶ Schedule & Host Live Classes ──▶ Track Engagement & Earnings
```

### C. Admin (Founder) Journey

```
Admin Sign In (/login with DB adminRole)
   ├──▶ Teacher Approvals (/admin/teacher-applications): Inspect Docs ─▶ Approve / Request Changes / Reject
   ├──▶ Course Moderation (/admin/courses): Review Syllabus ─▶ Publish / Reject / Suspend / Categories / Hide Reports
   └──▶ Billing & Payouts (/admin/billing): Adjust Pro Prices & Commission % ─▶ Refund Orders ─▶ Record Payouts
```

### D. AI Learning Journey

```
Student Action (/ai-hub or Course Player) ──▶ Node API (/api/v1/ai/*)
                                                 │
                              [Checks Free/Pro Quota & In-Memory Cache]
                                                 │
                                                 ▼
                                 Python FastAPI AI Service (/internal/v1/*)
                                    ├── /tutor/chat ──▶ OpenAI-compatible LLM (if configured) OR Rule Engine
                                    └── All 6 other AI features ──▶ Deterministic Rule Engine (Always)
```

---

## 5. Honest Summary of Problems & Missing Functionality

1. **Email Delivery Is Simulated (Logs Only):** No SMTP/SendGrid/Resend client exists—verification and password reset tokens are only logged on the backend, never emailed.
2. **Lesson Video Streaming & Uploads Are Missing:** `CourseEditorPage` cannot upload videos or lesson files; `CoursePlayerPage` displays a static placeholder box rather than an actual video player or downloadable file links.
3. **Live Video Rooms Are Simulated Links Only:** `LiveRoomProvider` only creates signed local URLs (`https://meet.skillsphere.local/rooms/...`); there is no actual LiveKit, Daily, or Jitsi SDK/API connection.
4. **Only 1 of 7 AI Features Calls a Real LLM:** Only `AI Tutor` calls OpenAI-compatible APIs (and doesn't pass chat history). Topic Explainer, Roadmaps, Recommendations, Insights, Assessment Assist, and Quiz Generation always run rule-based Python templates, `gemini` is unimplemented, and HTTP payload field mismatches limit syllabus retrieval & course recommendations.
5. **Payments Default to Sandbox & Gateways Are Incomplete:** Razorpay lacks raw webhook mapping & gateway refunds; Stripe lacks `client_secret`, publishable key, `stripe-signature` parsing, webhooks, and gateway refunds; teacher payouts are manual accounting records (`no bank/UPI API`); refunds do **not** invalidate issued certificates (`isValid` stays `true`).
6. **File Uploads Use Local Server Disk (`apps/api/storage/`):** Not S3/cloud object storage (breaks across stateless/multi-server deploys unless persistent disks are attached).
7. **Missing Admin Tools:** No Admin UI or API exists to view/suspend **students/users**, view/edit **enrollments**, manually revoke **certificates**, view **AI usage/cost metrics**, manage submitted **Institutional Inquiries**, or browse **Audit Logs**.
8. **Other UI Gaps:** Contact form (`/contact`) is client-side validation only; `CourseDetailPage` `Free Preview` shows a placeholder text banner; Profile avatar is a plain URL text box without image upload; Certificates & Invoices only use `window.print()` with no PDF download; AI Tutor chat is not saved across page reloads; `MessagesPage` has no new-chat user search.

---

## 6. What You Need to Do as the Founder of SkillSphere

### Daily / Weekly Operational Checklist

1. **Review Teacher Applications (`/admin/teacher-applications`):** Open submitted queues, download credentials (`Inspect`), verify identity/qualifications, and either `Approve`, `Request Changes` (with >=10-char feedback), or `Reject`.
2. **Moderate Submitted Courses (`/admin/courses`):** Check `Pending Review` courses for completeness, accurate pricing, and clean content before clicking `Publish Course`. Check `Reported Content` and `Community Reports` regularly and `Hide Content & Resolve` abuse/spam.
3. **Monitor Transactions, Refunds & Manual Payouts (`/admin/billing`):** Track course sales and Pro subscriptions. When teachers earn `availableBalance`, pay them externally via bank/UPI and record the UTR/reference in `Record Paid Settlement` so balances update accurately. Handle refund disputes via `Issue Refund`.
4. **Monitor MongoDB Directly (Until Admin Dashboards Are Built):** Because Admin screens do not yet show **Institutional Inquiries** (`institutionalInquiries`), **User/Student Management** (`users`), **AI Usage Costs** (`aiInteractions`), or **Audit Logs** (`auditLogs`), check those MongoDB Atlas collections weekly—especially `institutionalInquiries` for enterprise leads!

### Founder Decisions Required Before Public Launch

1. **Pick & Activate Real External Services:**
   - **Email:** Add SMTP/Resend/Postmark so registration verification and password resets actually reach inboxes.
   - **Video & File Hosting:** Connect Cloudflare Stream / Mux / S3 for lesson videos, PDFs, thumbnails, and verification documents instead of local disk.
   - **Live Classroom Video:** Integrate real LiveKit, Daily, or Zoom/Jitsi room creation instead of placeholder signed URLs.
   - **Payments:** Complete live Razorpay (and Stripe if targeting global cards) webhooks & automated refund calls before flipping `PAYMENT_PROVIDER` off `sandbox`.
   - **AI Upgrades:** Wire `OpenAICompatibleProvider` (and/or Gemini) across Roadmaps, Topic Explainer, Insights, and Quiz Generation if you want true generative AI across all tools instead of rule-based templates, and fix the Node↔FastAPI payload mismatches (`chunks`/`sections`, `course_id`/`id`).

### What Works Automatically Today vs. Requires Manual Founder Action

- **Automated Today:** Account creation/JWT sessions, course catalog search/filtering, free enrollment, server-validated quiz grading, automatic certificate issuance on 100% completion, real-time Socket.IO chat/Q&A/notifications, live session seat limits & attendance logging, daily/monthly AI rate & quota enforcement, 80/20 revenue math on orders, and audit log creation.
- **Requires Manual Founder Action Today:** Teacher vetting & approvals, course publication approvals, handling reports, issuing refunds, manually transferring & logging teacher payouts, answering `support@skillsphere-ai.example` emails, and checking MongoDB for `institutionalInquiries` / AI spend / user issues.
