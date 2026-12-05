# SkillSphere — Admin & Founder Control Guide

> This guide explains **everything you can control from the Admin interface**, exactly how permissions work, what changes in the database when you click each button, and—just as importantly—**what Admin controls are NOT built in the UI yet**.

---

## 1. Admin Login & Permissions

### How You Become an Admin

- **Security Design:** Nobody can sign up as an Admin from `/register`.
- Admin privileges come from the `adminRole` field on your user document inside MongoDB (`users` collection):
  - `"none"` → regular Learner / Teacher account.
  - `"admin"` or `"super_admin"` → full Admin Console access.
- Every Admin route on the website is protected by `<ProtectedRoute requireAdmin>` on the frontend **and** `requireAdmin` middleware on the Express backend (`apps/api`).
- **Where Admins Log In:** Log in normally at `/login`. Once logged in with an `admin` or `super_admin` account, the top Navbar displays an **Admin ▾** dropdown containing your **3 Admin Consoles**:
  1. **Teacher Approvals** (`/admin/teacher-applications`)
  2. **Course Moderation** (`/admin/courses`)
  3. **Billing & Payouts** (`/admin/billing`)
- _(Note: On your Learner Dashboard `/dashboard`, an **Admin Review Queue** shortcut card also appears.)_

---

## 2. Screen 1: Teacher Approvals (`/admin/teacher-applications`)

### Purpose

Prevents unvetted users from publishing courses or hosting live classes until you verify their identity and credentials.

### Controls & Exact Database Effects

- **Filter Tabs:** `All`, `Submitted`, `Under Review`, `Changes Requested`, `Approved`, `Rejected`, `Drafts`.
- **Search Box (`Search applications`):** Searches applications via `GET /api/v1/admin/teacher-applications`.
- **Queue Selection + Document Inspection:** Click any applicant in the left list (`GET /admin/teacher-applications/:id`) to inspect their bio, expertise, qualifications, experience, external `Portfolio`/`LinkedIn` links, and uploaded documents. Click **Inspect** next to any document (`GET /teacher-applications/:id/documents/:documentId`) to securely download the PDF/PNG/JPEG file.
- **Reviewer Decision Notes (`Textarea`):** Required (minimum 10 characters) when requesting changes or rejecting.
- **Action Buttons (`POST /api/v1/admin/teacher-applications/:id/review`):**
  1. **Start Review** _(shown when status is `submitted`)_: Marks application `under_review` in `teacherApplications` + writes `auditLogs`.
  2. **Approve Application**:
     - Sets `teacherApplications.status = "approved"`.
     - Updates `users`: sets `teacherStatus = "approved"` and **`capabilities.teacher = true`** (immediately unlocking Teacher Studio!).
     - Creates/updates public instructor profile in `teacherProfiles`.
     - Appends entry to `decisionHistory` and writes `auditLogs`.
  3. **Request Changes**:
     - Sets `teacherApplications.status = "changes_requested"` and unlocks the applicant's form so they can edit and re-submit. Updates `users.teacherStatus` and writes `auditLogs`.
  4. **Reject**:
     - Sets `teacherApplications.status = "rejected"`, keeps `capabilities.teacher = false`, saves feedback, and writes `auditLogs`.

---

## 3. Screen 2: Course & Community Moderation (`/admin/courses`)

This console has **4 tabs (`role="tab"`)**:

### Tab 1 — `Course Submissions`

- **Filters & Search:** `Pending Review` (default), `All`, `Published`, `Rejected`, `Suspended`, `Draft`, plus `Search courses` (`GET /api/v1/admin/courses`).
- **Syllabus Inspection:** Click any course on the left (`GET /admin/courses/:courseId`) to inspect metadata, pricing, and full module/lesson structure.
- **Moderation Notes (`Textarea`):** Optional on publish/restore; minimum 10 characters required on Reject or Suspend.
- **Moderation Buttons (`POST /api/v1/admin/courses/:courseId/moderate`):**
  - **Publish Course** _(when `pending_review` or `rejected`)_ → sets `courses.status = "published"` (making the course live in `/courses`) + logs to `auditLogs`.
  - **Reject** _(when `pending_review` or `published`)_ → sets `courses.status = "rejected"` + saves `moderationNotes` + logs to `auditLogs`.
  - **Suspend** _(when `published`)_ → pulls a live course down (`courses.status = "suspended"`) + logs to `auditLogs`.
  - **Restore to Published** _(when `suspended`)_ → restores `courses.status = "published"` + logs to `auditLogs`.

### Tab 2 — `Categories`

- Loads `GET /api/v1/admin/categories`.
- **Create Category Form:** Enter `Category Name` + `Description` (min 5 chars) → click **Create Category** (`POST /api/v1/admin/categories`). Creates a new category in `categories` collection (note: icon defaults to `"BookOpen"`).
- **Toggle Active / Inactive:** Click **Active** or **Inactive** beside any category (`PATCH /api/v1/admin/categories/:id`) to show or hide it from public discovery filters.

### Tab 3 — `Reported Content` (Course Reports)

- Lists student reports filed via `Report Course Content` on `/courses/:slug` (`GET /api/v1/admin/course-reports`).
- Enter `Resolution Notes`, then click **Resolve** or **Dismiss** (`PATCH /api/v1/admin/course-reports/:reportId`) to update `courseReports` status (`resolved` / `dismissed`) and record `auditLogs`. _(Note: Resolving a course report does NOT automatically suspend the course—switch to `Course Submissions` if you want to suspend it.)_

### Tab 4 — `Community Reports` (Reviews, Discussions & Messages)

- Lists reports against course reviews, Q&A discussion posts, or messages (`GET /api/v1/admin/community-reports`).
- Enter `Community Moderation Notes`, then choose:
  - **Hide Content & Resolve** (`action: "hide_target"`): Marks `communityReports` resolved, writes `auditLogs`, **and directly hides/deletes the target in MongoDB**:
    - If a review → sets `reviews.isHidden = true` and **recalculates `courses.ratingAverage` & `courses.ratingCount`**.
    - If a discussion post → sets `courseDiscussions.isHidden = true`.
    - If a chat message → sets `messages.isDeleted = true`.
  - **Dismiss** (`action: "dismiss"`): Closes the report without altering the reported post.

---

## 4. Screen 3: Billing, Pricing, Refunds & Payouts (`/admin/billing`)

Loads live plans (`GET /billing/plans`), all platform payments (`GET /admin/payments`), and payout history (`GET /admin/payouts`).

### Card 1 — `Plan Pricing & Commission`

- Edit authoritative server pricing in MongoDB (`billingSettings` collection):
  - `Pro Monthly (INR)` (default `149`)
  - `Pro Annual (INR)` (default `1188` = ₹99/mo × 12)
  - `Pro Monthly (USD)` (default `5`)
  - `Pro Annual (USD)` (default `48`)
  - `Platform Commission (%)` (`5` to `50`, default `20` — giving teachers `80%`)
- Click **Save Pricing Settings** (`PATCH /api/v1/admin/billing/settings`). Immediately updates prices used for all future `/pricing` checkouts + writes `auditLogs`. _(Does not retroactively alter existing paid orders or current active subscription periods.)_

### Card 2 — `Record Teacher Payout` (Manual Ledger Entry)

- Enter `Teacher User ID`, `Amount`, `Currency` (`INR` | `USD`), and `Settlement Reference (UTR / TX ID)` (e.g., your NEFT/UPI/bank transfer ID).
- Click **Record Paid Settlement** (`POST /api/v1/admin/payouts`).
- **What the server validates & writes:**
  1. Verifies the user exists and has `capabilities.teacher === true`.
  2. Recomputes the teacher's `availableBalance` (`totalNetEarnings - totalPaidOut`) and rejects (`400 INSUFFICIENT_BALANCE`) if `Amount > availableBalance`.
  3. Inserts a `payouts` document marked `status: "paid"` immediately + writes `auditLogs`.
- **Crucial Founder Note:** Clicking this button does **NOT send real money** through any bank, RazorpayX, or Stripe Connect API. You transfer money externally to the teacher's bank/UPI and use this form to record the receipt so their `Available` and `Paid Out` balances stay accurate.

### Card 3 — `Transaction Ledger` & Refunds

- Shows every course purchase and subscription payment (`paid`, `created`, `failed`, `refunded`).
- Set `Default Refund Reason`, then click **Issue Refund** on any `paid` order (`POST /api/v1/admin/payments/:paymentId/refund`).
- **What happens in the database:**
  1. Sets `payments.status = "refunded"` in MongoDB + logs `auditLogs`.
  2. If `course_purchase`: revokes access (`enrollments.status = "revoked"`) and decrements `courses.enrollmentCount`.
  3. If `subscription`: sets `subscriptions.status = "cancelled"` and downgrades `users.subscriptionTier = "free"`.
- **Two Crucial Refund Gaps to Know:**
  1. Refunds are **local database reversals only**—if you later enable live Razorpay/Stripe payments, you must also issue the money refund inside the Razorpay/Stripe Dashboard (or build gateway refund API calls).
  2. Refunding a course revokes `enrollments`, **but currently does NOT flip `CertificateModel.isValid = false`** (`certificates` remain `"Verified Credential"` unless updated manually in MongoDB).

### Card 4 — `Recent Teacher Payouts`

- Read-only ledger of recorded teacher settlements. _(Note: No admin invoice download button is rendered in `AdminBillingPage` even though the backend `GET /payments/me/:paymentId/invoice` endpoint allows admins.)_

---

## 5. What Is Missing from the Admin Panel (Honest Gap List)

There is **no Admin Dashboard UI or backend admin API** yet for:

| Missing Admin Capability               | Current Reality in Codebase                                                                                                                                                                                    |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Admin Overview Stats Dashboard**     | No single `/admin` home page with total users, revenue chart, or active learners (only 3 specialized Admin screens exist; `GET /users/admin-check` is a backend-only ping).                                    |
| **Managing Students / Users**          | **Not Implemented.** No screen or API route to search users, suspend/ban abusive accounts, view a user's enrollments, or promote/demote `adminRole` via UI.                                                    |
| **Managing Enrollments**               | **Not Implemented.** Admins cannot list enrollments or manually enroll/unenroll students (only indirect revocation via Refund).                                                                                |
| **Managing / Revoking Certificates**   | **Not Implemented.** `certificates.isValid` exists in MongoDB, and `/verify` checks it, but no Admin UI or API exists to list or revoke certificates.                                                          |
| **Monitoring Institutional Inquiries** | **Frontend submit exists, Admin view missing.** Submissions from `/pricing` go into MongoDB `institutionalInquiries`, which has no Admin GET/PATCH API or UI yet—you must view them directly in MongoDB Atlas. |
| **Monitoring AI Usage & Spend**        | **Not Implemented.** `aiInteractions` logs every request's tokens & `estimatedCostUsd`, but no Admin screen or API displays usage/cost analytics.                                                              |
| **Viewing Audit Logs**                 | **Backend repository method only.** `auditLogs` records every teacher/course/billing/moderation action, and `listAuditLogsForTarget` exists in code, but no HTTP route or Admin UI exposes it.                 |
| **Live Class & Message Oversight**     | **Not Implemented** (aside from hidden messages triggered via user-filed `Community Reports`).                                                                                                                 |
