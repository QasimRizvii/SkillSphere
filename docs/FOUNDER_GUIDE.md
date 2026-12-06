# SkillSphere — Complete Founder Guide (Plain-English Platform Manual)

> **Who this guide is for:** You, the Founder and Owner of SkillSphere (`skillsphere-ai`). This manual explains how the entire website works across every role, what you control from the **Owner Control Center (`/owner`)**, what already runs against MongoDB, and which external keys/accounts are still needed before public launch.

---

## 1. The Big Picture: Three Parts Working Together

Think of SkillSphere like an international **online university campus with three coordinated departments**:

1. **The Campus Screens (`apps/web`)**: What visitors, students, teachers, admins, and you see in Chrome or mobile (`http://localhost:5173` locally). Includes role-aware navigation, dark/light theme support, multi-language interface switching (`en`, `hi`, `es`), IANA timezone date formatting, and responsive drawers.
2. **The Main Office & Vault (`apps/api` + MongoDB)**: Your Node/Express server (`http://localhost:4000/api/v1`) that checks passwords, MFA codes, permissions, course enrollments, quiz scores, certificates, and payments, storing every permanent record in **MongoDB**.
3. **The AI Tutor & Planning Desk (`apps/ai-service`)**: Your Python FastAPI service (`http://localhost:8000`) connected securely behind your Main Office using an internal secret key so no AI API keys ever reach a student's browser.

---

## 2. Role-Aware Experience (Guest, Student, Teacher, Admin, Owner)

Every account can hold clear capabilities enforced strictly on the server:

- **Guests (Not Signed In):** Browse Home, Explore Courses, AI Hub overview, How It Works, For Teachers, Pricing, About, Contact, and Verify Certificate (`/verify`), and see clear **Log In** and **Sign Up Free** buttons.
- **Student Login / Registration (`/login`, `/register`):** Users can select **Continue as a Student** or **Continue as a Teacher**. Selecting "Teacher" during signup is only an intent helper—**it never grants teaching permissions on its own**. A brand-new teacher applicant is routed to **Apply to Teach (`/teach/apply`)** until an Admin or Owner approves their credentials.
- **Role-Specific Navigation (`Navbar`):**
  - **Students** see `Dashboard`, `Explore Courses`, `AI Hub`, `Certificates` (`/dashboard?tab=certificates`), `More` (`Live Classes`, `Messages`, `Billing`, `Teach on SkillSphere`), Notifications, Profile menu, and `Sign Out`.
  - **Teachers** see `Teacher Dashboard`, `Course Studio` (`/teacher/courses/new`), `Live Classes`, `Messages`, `Learning` menu (`Student Dashboard`, `Explore Courses`, `AI Hub`, `Billing`), Notifications, and Profile menu.
  - **Moderator Admins (`admin`)** see `Teacher Approvals`, `Course Moderation`, `Billing & Payouts`, `Dashboard`, `AI Hub`. Regular Admins **cannot** see or access Owner-only controls (`/owner`).
  - **Platform Owner (`owner` / `super_admin`)** sees `Owner Portal` (`/owner`), `Courses`, `Users`, `Website CMS`, `Settings`, `Workspace` dropdown, Notifications, and `Account menu`.
  - On **mobile & tablet**, the Notification Bell sits cleanly beside the hamburger drawer toggle, and the mobile drawer renders that user's role links directly.

---

## 3. Your Central Owner Control Center (`/owner`)

Protected strictly by `requireOwner()` on the backend and frontend routes:

1. **Overview & Real Platform Analytics:** Total students, teachers, published courses, enrollments, certificates issued, real active user metrics (active accounts & 30-day active logins), recent registrations & enrollments, and clearly separated **Live vs Sandbox revenue**.
2. **Teacher Approval Queue:** Inspect submitted teacher applications (`submitted` & `under_review`), review uploaded ID/degree documents, and **Approve**, **Request Changes**, or **Reject**.
3. **Course Management & Direct Publishing:** Create official SkillSphere courses directly (`/owner/courses/new`), upload cover thumbnails and lesson video/PDF files, configure completion rules & quizzes, generate AI quiz drafts (`/owner/ai/generate-quiz`), **Preview Syllabus & Lessons**, **Publish Immediately**, **Unpublish**, **Suspend**, **Restore to Draft**, **Archive**, or **Permanently Delete**.
4. **User, Session & Enrollment Governance:** View all registered users, inspect enrollment history, **Suspend/Activate** accounts (automatically revoking active login sessions), **Revoke All User Sessions** or individual sessions, and **Revoke/Restore Course Enrollments**.
5. **Certificates Control:** View all issued certificates and **Revoke** or **Restore** public verification validity (`/verify`).
6. **Website Content (CMS):** Edit Homepage Hero copy, Site Announcement Banner, About Highlights, Contact Info, Pricing Notes, Navbar/Footer Links, and FAQs—save drafts, preview changes in a modal, and **Publish Live** across the website without writing code.
7. **Platform Settings & Maintenance Mode:** Edit Site Name, Tagline, Logo URL, Support Email/Phone/Address, Free/Pro AI daily limits, toggle new Registrations or Teacher Applications, or enable **Maintenance Mode** (while keeping `/contact` and Owner/Admin access reachable).
8. **Broadcast Notifications:** Send real-time alerts (`all_users`, `students`, `teachers`, or specific user IDs) via Socket.IO + Notification Bell.
9. **Support Inbox & Security Audit Logs:** Manage submitted `/contact` tickets and `/pricing` institutional leads, and inspect immutable audit logs of security/governance actions.

---

## 4. Account Settings, Multi-Language UI, Timezones, MFA & Active Sessions (`/profile`)

- **Personal Info & Real Photo Upload:** Upload a `PNG`, `JPEG`, or `WEBP` photo (up to `5 MB`, verified via server magic bytes), remove/replace it anytime (with clean initials fallback), and update full name, phone number, headline, bio, or optional external avatar URL.
- **Multi-Language Support (`en`, `hi`, `es`):** Switching language updates `<html lang>` and core navigation, account settings, and controls between **English**, **Hindi (`हिन्दी`)**, and **Spanish (`Español`)**, displaying an honest coverage badge noting that author-written course lessons stay in their original language.
- **Timezone & International Dates:** Searchable IANA timezone picker + one-click **Auto-Detect**, plus live clock preview. Dates across Profile, Active Sessions, Dashboard Certificates, Billing invoices, Live Classes, Messages, and Owner Control Center format into the user's chosen timezone.
- **Two-Factor Authentication (TOTP MFA):** Displays secret key + copyable `otpauthUri` for Google Authenticator / 1Password / Authy. Single-use recovery backup codes are generated and hashed atomically when verified in `enableMfa`, matching login recovery verification 100%.
- **Active Sessions & Connected Devices:** Shows parsed Browser/OS (e.g., `Chrome on Windows`), IP address, `Signed in`, `Last active` (throttled activity updates), and `Expires` timestamps, with confirmation dialogs for **Revoke Session**, **Sign Out Other Devices** (`DELETE /auth/sessions/others`), and **Sign Out All**.

---

## 5. AI Learning Hub & Grounded Study Assistance (`/ai-hub`, Course Player, Quiz Studio)

- **Grounded Tutor (`/ai-hub` & Course Player Drawer):** Passes multi-turn conversation `history`, matches both course `chunks` and `sections`/`level` inside Python `CourseContextRetriever`, persists `/ai-hub` chats cleanly per session, isolates Course Player drawer chats **per lesson**, supports pressing `Enter` to submit, and rolls back failed optimistic messages without clearing your typed text.
- **Roadmaps, Explainers, Quiz Hints, Insights & Recommendations:** Fixes `course_id` matching so roadmap milestones & recommendations return real published catalog matches, bills zero fake USD costs for non-LLM fallbacks, counts **Skill Gap & Insights** as a single daily quota unit, blocks learners whose enrollment was `revoked`, and supports Owner Studio quiz generation (`/owner/ai/generate-quiz`).
- **Honest LLM Configuration Status:** Every endpoint calls OpenAI-compatible or Gemini OpenAI-compatible APIs when `AI_PROVIDER`, `AI_MODEL`, and a real `AI_API_KEY` are set in `.env`. Without an API key in non-test mode, the AI service returns a clear setup error (`503 AI_PROVIDER_NOT_CONFIGURED`) unless offline deterministic preview (`AI_ALLOW_DETERMINISTIC_FALLBACK=true`) is explicitly enabled.

---

## 6. What Still Needs Your Action Before Public Launch

1. **Email Delivery Service (SMTP / Resend / Postmark):** Required so real students receive verification and password reset emails (currently logged in dev).
2. **Live `AI_API_KEY` in `.env`:** Required for live external AI answers across Tutor, Roadmaps, Topic Explainer, Insights, Recommendations, and Quiz Generation.
3. **Hosting, Custom Domain & MongoDB Atlas Setup:** Deploy containers/apps over HTTPS, whitelist production server IPs in Atlas Network Access, and enable Atlas Continuous Backups (PITR).
4. **Cloud File Storage (S3 / Cloudflare R2):** Required before scaling beyond a single disk container so uploaded avatars, thumbnails, lesson videos, and teacher IDs persist across deployments.
5. **Live Payment Credentials (Only If Selling Paid Courses/Pro Immediately):** Complete Razorpay/Stripe live checkout & webhooks before switching off `PAYMENT_PROVIDER=sandbox`.
6. **Legal Entity Copy:** Replace placeholder legal contact details (`/terms`, `/privacy`, `/refund-policy`) with your registered business details and live support inbox.
