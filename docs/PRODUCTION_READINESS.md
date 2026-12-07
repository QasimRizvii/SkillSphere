# SkillSphere — Production Readiness Audit

> **Audience:** Platform Founder (Non-Technical Summary + Technical Reference)  
> **Audit Scope:** Current source code across `apps/web`, `apps/api`, `apps/ai-service`, `packages/*`, `.github/workflows/ci.yml`, and `infrastructure/` (live secrets are never exposed or committed).  
> **Important Rule:** Automated unit, integration, `pytest`, and Playwright E2E checks verify application behavior locally—they do **not** confirm live cloud services until real external credentials, DNS, and production hosting checks below are completed.

---

## Overall Verdict by Area

| #   | Area                                    | Overall Verdict               | Launch Blocker?                                                                 |
| --- | --------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------- |
| 1   | MongoDB Atlas & Migration               | **Mostly Ready**              | Yes (Atlas IP whitelist + compiled `db:migrate:prod` in Docker)                 |
| 2   | SMTP Email Verification & Reset         | **Not Launch Ready**          | Yes (Users cannot receive verification or reset emails yet)                     |
| 3   | Razorpay / Stripe Payments              | **Sandbox Only**              | Yes if charging money at launch (Optional if launching Free-only)               |
| 4   | AI Service & Usage Limits               | **Code Complete / Needs Key** | Needs live `AI_API_KEY` + deployed Python sidecar (falls back only if opted in) |
| 5   | File Storage & Upload Security          | **Local Disk Only**           | Yes for ephemeral Docker / multi-server cloud hosting                           |
| 6   | MFA, Sessions, Rate Limiting & Security | **Strong Core**               | Yes (Reject `dev_only_*` defaults in prod; add `TOTP_ENCRYPTION_KEY`)           |
| 7   | Database Backup & Restore               | **Needs Upgrade**             | Yes (Use Atlas Continuous PITR or `mongodump` rather than plain JSON)           |
| 8   | Error Monitoring, Logging & Health      | **Basic Only**                | Strongly recommended pre-launch (Add Sentry + `/health/ready` alerts)           |
| 9   | Privacy, Terms & Launch Compliance      | **Partial**                   | Yes (Legal entity details, domain email, cookie banner, remove `.example`)      |
| 10  | Frontend & Backend Deployment           | **Docker/CI Ready**           | Yes (Cloud host, HTTPS reverse proxy `/api/v1` & `/socket.io`, lockfile)        |

---

## Key Updates Verified in Phases 2–6

- **Centralized Admin Panel & RBAC Isolation (`/admin`):** Enforced via `requireAdmin()` and granular `requirePermission(...)` on backend APIs (`/admin/users/*`, `/admin/courses/*`, `/admin/cms/*`, `/admin/settings`, `/admin/notifications/broadcast`, `/admin/ai/*`, `/admin/finance/*`, `/admin/marketing/*`, `/admin/feature-flags`, `/admin/system/*`, `/admin/admins/*`) and permission-aware frontend navigation in `Navbar`/`AppRouter`/`AdminPortalPage`. Delegated `admin` users only access modules included in their `adminPermissions`.
- **MFA Backup-Code Integrity (`apps/api/src/modules/auth/auth.service.ts`):** Resolved the bug where `setupMfa()` returned unpersisted backup codes separate from `enableMfa()`. Now `setupMfa()` stores only the encrypted pending TOTP secret (`backupCodes: []`), and `enableMfa()` generates, hashes, saves, and returns the exact working single-use backup codes once verification passes.
- **Sessions & Multi-Device Revocation:** `auth.middleware.ts` refreshes session `lastUsedAt` (throttled >60s); `DELETE /api/v1/auth/sessions/others` revokes every non-current session while preserving the active browser session; `ProfilePage.tsx` parses browser/OS honestly without fabricating IP geolocation and requires confirmation modals before revoking sessions.
- **Avatar Upload & Preferences:** `/users/me/avatar` uses `multer` (`5 MB` limit) + `detectMagicMimeType` PNG/JPEG/WEBP validation (`ALLOWED_IMAGE_MIME_TYPES`), storing cleanly under `LocalCourseMediaStorage` (ready for an S3/R2 adapter swap). IANA timezone validation runs via `Intl.DateTimeFormat`, UI language (`en`, `hi`, `es`) persists to MongoDB and syncs `<html lang>`, and dates across key pages render in the user's selected timezone.
- **AI Service Cross-Service Fixes (`apps/ai-service` & `apps/api/src/modules/ai`):**
  - `CourseContextInput` & `CourseContextRetriever` now ingest both structured `chunks` (with `level`) and `sections`.
  - Fixed `course_id` vs `id` matching in Roadmaps & Recommendations and multi-word interest/goal tokenization.
  - Wired multi-turn `history` and structured JSON LLM prompts across **all 9 endpoints** in `OpenAICompatibleProvider` (supporting `openai`, `openai_compatible`, and `gemini`).
  - Unconfigured `.env` environments now return an explicit `503 AI_PROVIDER_NOT_CONFIGURED` setup message instead of silently impersonating live AI or charging fake `estimatedCostUsd` values (`AI_ALLOW_DETERMINISTIC_FALLBACK=true` remains available explicitly for offline preview; tests use isolated test mode).
  - Blocked `revoked` enrollments from Tutor/Assist AI calls, fixed Insights double quota consumption (now logs 1 request) and `userId`-filtered attempt queries, switched AI rate limiting to `req.auth?.userId ?? req.ip`, and added `/admin/ai/generate-quiz`.

---

## Remaining Production Actions Before Going Live

1. **Email Transport (`auth.mailer.ts`):** Wire `nodemailer` / Resend / Postmark + verify SPF/DKIM DNS records.
2. **Secrets & Key Separation (`env.ts` / `config.py` / `totp.ts`):** Add startup failure in `NODE_ENV=production` when `AI_SERVICE_INTERNAL_SECRET`, `LIVE_VIDEO_ROOM_SECRET`, or payment webhook secrets equal `dev_only_*` placeholders, and add a dedicated `TOTP_ENCRYPTION_KEY`.
3. **External Credentials:** Set live `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`; configure `MONGODB_URI` with Atlas IP allowlist and PITR backups; switch storage from local disk to S3 / Cloudflare R2 for multi-container hosting.
4. **Live Payments (If Charging at Launch):** Complete Razorpay/Stripe live webhooks (`PAYMENT_WEBHOOK_SECRET`), frontend checkout modal gateway widgets, and live gateway refund calls before disabling `PAYMENT_PROVIDER=sandbox`.
5. **Distributed Cache & Rate Limits (`REDIS_URL`):** Recommended before running multiple backend replicas.
6. **Legal & Monitoring:** Replace placeholder legal entity text & `.example` emails, add cookie notice banner, configure Sentry + uptime checks against `/api/v1/health/ready`, and wire `/api/v1` + `/socket.io` TLS proxy routes in production web server config.
