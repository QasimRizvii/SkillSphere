# SkillSphere — Centralized Admin Panel Guide

> This guide explains **how SkillSphere's single centralized Admin Control Panel (`/admin`) works**, how Super Admins and scoped Administrators share governance via **granular RBAC permissions (`adminPermissions`)**, and what every module updates in MongoDB.

---

## 1. Unified Admin Login, Roles & Granular RBAC

- **No Separate Owner Panel:** SkillSphere uses **one unified Admin Panel at `/admin`** (`AdminPortalPage`). Legacy `/owner` routes and owner-only interfaces have been retired and merged cleanly into `/admin`.
- **Role Hierarchy (`users.adminRole`):**
  - `"none"` → regular Student / Teacher account (cannot access `/admin` or any admin API).
  - `"admin"` → **Scoped Administrator** whose sidebar sections and backend API access are enforced strictly by `users.adminPermissions[]` (default-deny).
  - `"super_admin"` → **Primary Super Administrator** with automatic full access (`ALL_ADMIN_PERMISSIONS`). Cannot self-suspend, self-delete, or remove the last active `super_admin`.
- **12 Granular Permissions (`AdminPermission`):**
  - `analytics:read`, `website:manage`, `courses:manage`, `students:manage`, `teachers:manage`, `features:manage`, `ai:manage`, `finance:manage`, `marketing:manage`, `settings:manage`, `security:manage`, `system:manage`.
- **Bootstrap CLI:** Set `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`, and `ADMIN_BOOTSTRAP_NAME` in the environment and run:
  ```bash
  pnpm --filter @skillsphere/api bootstrap:admin
  ```
- **Logging In:** Sign in at `/login`. Admins and Super Admins are routed directly to `/admin` (with deep links `/admin/courses`, `/admin/teacher-applications`, `/admin/billing` opening the matching module inside the centralized portal).

---

## 2. Centralized Admin Panel Modules (A–K)

1. **Dashboard Overview (`analytics:read`):** Live KPIs (students, teachers, published & pending courses, total & 30d revenue, Pro subscriptions, pending teacher applications, AI usage & estimated USD cost, security events), date-range switcher (`7d` / `30d` / `90d`), interactive SVG charts, and recent activity feeds.
2. **Website Management & Support (`website:manage`):** CMS draft/preview/publish workflow covering Hero copy, Announcement Banner, About, Contact, Pricing copy, Navbar/Footer links, FAQs, **SEO Metadata** (`seoTitle`, `seoDescription`, `seoOgImageUrl`), **Static Legal Policies** (Privacy, Terms, Refund), and the **Contact Submissions Support Inbox**.
3. **Course Management (`courses:manage`):** Filter/search all courses, preview syllabus, create/edit courses directly in **Admin Course Studio** (`/admin/courses/new`, `/admin/courses/:courseId/edit`), apply **Course Discounts (0–90%)**, publish immediately, unpublish, approve/reject teacher submissions, archive/restore/delete (blocked if enrolled), manage Categories CRUD, and resolve Course & Community Reports.
4. **Student & Certificate Governance (`students:manage`):** Search/filter accounts by role & status, inspect enrollments/progress/certificates, revoke/restore enrollment access, suspend/reactivate accounts (immediately revoking sessions), and revoke or restore issued certificates.
5. **Teacher Management & Payout Splits (`teachers:manage`):** Review teacher applications (`approve`, `request_changes`, `reject`, download verification documents), view the Verified Teachers Directory (courses, enrollments, gross revenue, payouts), and set **Custom Per-Teacher Commission Splits (%)**.
6. **Feature Flags (`features:manage`):** Toggle platform modules (`ai_hub`, `live_classes`, `discussions`, `direct_messages`, `teacher_applications`, `paid_checkout`, `pro_subscriptions`, `certificates`, `coupons_marketing`, `multi_language`), adjust rollout %, and restrict by role or schedule window.
7. **AI Management (`ai:manage`):** Monitor 30-day & daily AI request volume, 14-day SVG usage chart, tool breakdown, estimated USD cost, top AI users, and set **per-user custom daily AI quota overrides** (`customDailyAiLimit`) without exposing API keys.
8. **Payments, Finance & Coupons (`finance:manage`):** Transactions ledger, issue refunds cleanly, record teacher payouts, update Pro pricing & default commission %, manage **Promotional Coupons** (`percent` / `fixed`), and track Institutional Leads.
9. **Marketing & Broadcasts (`marketing:manage`):** Launch promotional campaigns (`banner`, `homepage`, `email`, `in_app`) optionally linked to coupons, and send real-time Socket.IO notification broadcasts (`all`, `students`, `teachers`, `user`).
10. **Platform Settings (`settings:manage`):** Edit branding (`siteName`, `tagline`, `logoUrl`, `faviconUrl`), theme & accent defaults, regional currency/timezone/languages, registration & teacher application toggles, global AI limits, read-only SMTP status, and Maintenance Mode.
11. **Security & Administrators (`security:manage`):** Create additional Admins or Super Admins, assign/edit granular permissions checklist, revoke active user sessions individually or in bulk, and filter immutable security audit logs.
12. **System Health (`system:manage`):** View read-only MongoDB connectivity, ping latency, database/storage sizes, `storage/` disk file counts, AI/email health status, collection row counts, and backup runbook summary.
