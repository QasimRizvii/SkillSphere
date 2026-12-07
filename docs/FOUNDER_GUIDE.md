# SkillSphere — Complete Founder Guide (Plain-English Platform Manual)

> **Who this guide is for:** You, the Founder and Primary Super Admin of SkillSphere (`skillsphere-ai`). This manual explains how the entire website works across every role, what you control from the **Centralized Admin Panel (`/admin`)**, what runs against MongoDB, and which external keys/accounts are needed before public launch.

---

## 1. The Big Picture: Three Parts Working Together

1. **The Web Platform (`apps/web`)**: What visitors, students, teachers, and admins interact with (`http://localhost:5173` locally). Features role-aware navigation, dark/light theme support, multi-language switching (`en`, `hi`, `es`), IANA timezone date formatting, and responsive drawers.
2. **The API & Database (`apps/api` + MongoDB)**: Your Node/Express server (`http://localhost:4000/api/v1`) that verifies passwords, TOTP MFA codes, granular RBAC permissions, enrollments, quiz grades, certificates, coupons, feature flags, and payments in **MongoDB**.
3. **The AI Tutor Service (`apps/ai-service`)**: Your Python FastAPI service (`http://localhost:8000`) connected securely behind the API using an internal secret key so AI provider keys never reach browsers.

---

## 2. Role-Aware Experience & Centralized Admin Architecture

- **Guests (Not Signed In):** Browse Home, Explore Courses, AI Hub overview, How It Works, For Teachers, Pricing, About, Contact, and Verify Certificate (`/verify`).
- **Students & Teachers (`/login`, `/register`):** Sign up or log in with distinct Student vs Teacher intent cards. Selecting Teacher during registration guides the user to `/teach/apply` — teaching capability is granted **only** after an authorized Admin approves their verified application.
- **One Centralized Admin Panel (`/admin`):**
  - **Primary Super Admin (`super_admin`):** Holds all 12 governance permissions (`ALL_ADMIN_PERMISSIONS`), creates & assigns team Admins, manages every platform module, and is protected against accidental self-lockout or deletion.
  - **Scoped Administrators (`admin`):** Access only the Admin Panel sidebar modules explicitly permitted by `users.adminPermissions[]` (enforced strictly server-side with `requirePermission(...)`).
  - Legacy `/owner` routes and duplicate owner UIs have been consolidated cleanly into `/admin`.

---

## 3. Pre-Launch Configuration Checklist

1. **Primary Super Admin Account:** Configure `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`, and `ADMIN_BOOTSTRAP_NAME`, run `pnpm --filter @skillsphere/api db:migrate` + `pnpm --filter @skillsphere/api bootstrap:admin`, enable TOTP 2FA on `/profile`, and store backup recovery codes offline.
2. **SMTP Email Delivery:** Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` so real learners receive verification and password reset emails.
3. **AI Provider Key (`AI_API_KEY`):** Configure `AI_PROVIDER` and `AI_API_KEY` inside `.env` for live LLM responses in `apps/ai-service`.
4. **MongoDB Atlas & Automated Backups:** Point `MONGODB_URI` to Atlas with IP allowlisting and continuous backups.
5. **Cloud Media Storage:** Mount persistent volume or object storage for `apps/api/storage` uploads across container restarts.
6. **Live Payment Keys:** Leave `PAYMENT_PROVIDER=sandbox` during testing; configure Razorpay/Stripe live keys and webhooks only when ready to collect live payments.
