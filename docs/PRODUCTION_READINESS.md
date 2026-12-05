# SkillSphere — Production Readiness Audit

> **Audience:** Platform Founder (Non-Technical Summary + Technical Reference)  
> **Audit Scope:** Actual code & configuration across `apps/web`, `apps/api`, `apps/ai-service`, `packages/*`, `.github/workflows/ci.yml`, and `infrastructure/` (live production secrets were not read or modified).  
> **Important Rule:** Passing local automated tests and local MongoDB acceptance checks confirms application logic works — it does **not** by itself certify live cloud readiness until external providers, security hardening gaps, and deployment steps below are completed.

---

## Status Classification Key

- **Verified working** — Real code, API, UI, and/or tests ran and passed in this repository.
- **Implemented but not tested with a real production service** — Code exists, but has never been verified end-to-end against live external cloud credentials.
- **Not implemented** — Feature, adapter, or safeguard does not exist yet in the codebase.
- **Requires founder action** — Needs business registration, cloud account creation, billing/DNS setup, legal copy, or approval from you.

---

## Overall Verdict by Area

| #   | Area                                    | Overall Verdict      | Launch Blocker?                                                       |
| --- | --------------------------------------- | -------------------- | --------------------------------------------------------------------- |
| 1   | MongoDB Atlas & Migration               | **Mostly Ready**     | Yes (Atlas IP whitelist + production migration runner)                |
| 2   | SMTP Email Verification & Reset         | **Not Launch Ready** | Yes (Users cannot receive verification or reset emails)               |
| 3   | Razorpay / Stripe Payments              | **Sandbox Only**     | Yes if charging money at launch (Optional if launching Free-only)     |
| 4   | AI Service & Usage Limits               | **Hybrid / Partial** | Recommended fix (8/9 AI endpoints deterministic; payload mismatches)  |
| 5   | File Storage & Upload Security          | **Local Disk Only**  | Yes for Docker / multi-server cloud hosting                           |
| 6   | MFA, Sessions, Rate Limiting & Security | **Strong Core**      | Yes (Reject `dev_only_*` defaults in prod; fix MFA/Redis gaps)        |
| 7   | Database Backup & Restore               | **Needs Upgrade**    | Yes (Custom JSON scripts drop BSON types; use Atlas PITR/`mongodump`) |
| 8   | Error Monitoring, Logging & Health      | **Basic Only**       | Recommended pre-launch (Add Sentry / error tracking + alerts)         |
| 9   | Privacy, Terms & Launch Compliance      | **Partial**          | Yes (Legal entity details, real support email, sandbox wording)       |
| 10  | Frontend & Backend Deployment           | **Docker/CI Ready**  | Yes (Hosting, domain/HTTPS proxy, lockfile & URL hardening)           |

---

## Detailed Audit Across All 10 Areas

### 1. MongoDB Atlas Connectivity & Production Migration

- **Verified working**
  - `apps/api/src/database/mongo.ts` (`connectToDatabase`, `disconnectFromDatabase`, `checkDatabaseHealth`) configures a 5-second server selection timeout, 45-second socket timeout, Pino connection logging, and graceful shutdown on `SIGINT`/`SIGTERM`.
  - `apps/api/src/scripts/migrate.ts` (`runDatabaseMigrations`) runs non-destructive index synchronization (`syncIndexes()`) across all 30 Mongoose models and safely backfills missing flags (`mfaEnabled`, `certificateSettings`, default `PlatformSettingsModel` & `PlatformContentModel`). Confirmed working live (`indexesSynced: 31`) against MongoDB `v8.2.6`.
- **Implemented but not tested with a real production service**
  - Cloud `mongodb+srv://` connectivity using `MONGODB_URI`.
- **Requires founder action**
  - Add your deployment server IP (and home IP if running scripts locally) in **MongoDB Atlas → Network Access** (currently blocked with `SSL alert number 80`).
  - Select a dedicated production cluster tier (`M10+` if enabling automated cloud backups).
- **Not implemented (Outstanding Gaps)**
  - **Compiled Production Migration Command (`db:migrate:prod`)**:
    - _What it does:_ Runs database migrations using compiled JavaScript (`node dist/scripts/migrate.js`) inside Docker/production servers.
    - _Why SkillSphere needs it:_ Currently `db:migrate` calls `tsx` (a dev-only package), and `apps/api/Dockerfile` does not copy `tsx` or `src/`, so migrations cannot run inside the production Docker image.
    - _What you need to configure:_ Have engineering add a `db:migrate:prod` script before containerized deployment (or run migrations from CI/admin shell).
    - _Costs money?_ No.
    - _Required before launch?_ **Yes** (if deploying via Docker).
  - **Fail-Fast Startup & Explicit Pool Sizing**:
    - _What it does:_ Stops the API from starting silently without a database (`server.ts` currently ignores `connectToDatabase()` returning `false`) and configures `maxPoolSize`.
    - _Why SkillSphere needs it:_ Prevents hosting load balancers from thinking a database-less API is healthy (`/api/v1/health` still returns `200`).
    - _What you need to configure:_ Set health checks to `/api/v1/health/ready` (instead of `/api/v1/health`) and have engineering fail startup in production if MongoDB cannot connect.
    - _Costs money?_ No.
    - _Required before launch?_ **Yes**.

---

### 2. SMTP Email Verification & Password Recovery

- **Verified working**
  - `apps/api/src/modules/auth/auth.service.ts` generates cryptographically random 24-hour email verification tokens and 30-minute password-reset tokens stored as HMAC-SHA256 hashes in `AuthTokenModel` (auto-expiring TTL index). Password resets immediately revoke active sessions.
  - Frontend pages `/verify-email`, `/forgot-password`, and `/reset-password` call working backend APIs (`POST /api/v1/auth/*`).
- **Not implemented (Critical Launch Blocker)**
  - **Real Email Delivery Provider (`auth.mailer.ts`)**:
    - _What it does:_ Sends actual verification links, password reset emails, and teacher status emails to users' inboxes.
    - _Why SkillSphere needs it:_ Currently `LoggingAuthNotificationSender` only prints metadata to server logs and discards the secret reset/verification token (`apps/api/package.json` has no email library installed). Without it, real users cannot verify their email, recover forgotten passwords, or apply to become teachers.
    - _What you need to configure:_ Pick an email service (Resend, Postmark, SendGrid, or AWS SES), verify your domain's DNS records (SPF/DKIM), obtain an API/SMTP key, and wire the email adapter.
    - _Costs money?_ Most providers have a **free tier** (typically 100–3,000 emails/month) and cost ~\$15–\$25/month once you grow.
    - _Required before launch?_ **Yes — Launch Blocker**.
  - **"Resend Verification Email" UI Button & Global Verified-Email Enforcement**:
    - _What it does:_ Lets students click "Resend verification email" if their link expired (`resendVerificationEmail` exists in `authService.ts` but has no UI button) and optionally enforces email verification before enrolling (`requireVerifiedEmail()` exists in `auth.middleware.ts` but is only enforced for teacher applications).
    - _Why SkillSphere needs it:_ Prevents support tickets when verification emails expire or land in spam.
    - _What you need to configure:_ Engineering UI hookup (`VerifyEmailPage` / `ProfilePage`).
    - _Costs money?_ No.
    - _Required before launch?_ **Recommended before launch**.

---

### 3. Razorpay / Stripe Production Payment Integration

- **Verified working**
  - Server-authoritative catalog pricing, 80/20 platform/teacher revenue split (`BillingService`), idempotent webhook event tracking (`processedEventIds`), Pro subscription toggle, printable invoice breakdown, and full sandbox checkout tested in integration + E2E tests.
- **Implemented but not tested with a real production service**
  - Basic HTTP `fetch` order/PaymentIntent creation inside `ConfigurablePaymentGatewayProvider` (`apps/api/src/integrations/payments/paymentGatewayProvider.ts`) for `razorpay` and `stripe`.
- **Not implemented (Required Before Accepting Real Money)**
  - **Live Checkout UI & Gateway Webhooks / Refunds**:
    - _What it does:_ Renders real Razorpay Checkout / Stripe Elements inside `CheckoutModal.tsx`, returns `client_secret` (Stripe) or `keyId` (Razorpay), parses live Stripe (`stripe-signature`) and Razorpay webhook events, calls real gateway Refund APIs (current refunds only update MongoDB), and blocks `PAYMENT_PROVIDER=sandbox` in `NODE_ENV=production`.
    - _Why SkillSphere needs it:_ Currently `CheckoutModal.tsx` only shows `"Approve Sandbox Payment"` and `"Simulate Failed Payment"` buttons, so no real card/UPI payment can be collected.
    - _What you need to configure:_ Complete Razorpay and/or Stripe KYC business verification, obtain live API keys and webhook signing secrets, enable live UI + webhook adapters, and explicitly approve switching `PAYMENT_PROVIDER` from `sandbox` to `razorpay`/`stripe`.
    - _Costs money?_ **Per-transaction fees** (~2% Razorpay domestic / ~2.9% + \$0.30 Stripe) plus optional payout fees if automating teacher transfers later.
    - _Required before launch?_ **Yes if charging paid courses/Pro plans on Day 1** (can stay disabled if launching free courses only).
- **Requires founder action**
  - Formal owner sign-off is required before enabling live charges (`PAYMENT_PROVIDER=razorpay` or `stripe`).

---

### 4. AI Service Connectivity, Provider Configuration & Usage Limits

- **Verified working**
  - `apps/api/src/modules/ai/ai.service.ts` enforces daily request limits (dynamically reading Owner-configured `freeDailyAiLimit` & `proDailyAiLimit` from `PlatformSettingsModel`), daily token caps, monthly request caps, and prompt-injection filtering; `apps/ai-service/app/api/health.py` responds cleanly to readiness checks.
- **Implemented but not tested with a real production service**
  - Live LLM chat call in `apps/ai-service/app/providers/http_providers.py` (`OpenAICompatibleProvider.tutor_chat`). All unit/integration tests so far used deterministic mocks.
- **Not implemented (Outstanding Gaps)**
  - **Real LLM Generation for Remaining 8 AI Features + Payload Fixes**:
    - _What it does:_ Powers Topic Explainer, Roadmaps, Study Plans, Quiz Generation, Quiz Hints, Course Recommendations, Skill-Gap Analysis, and Progress Insights with a real LLM, forwards multi-turn `history` in AI Tutor, and fixes Node ↔ Python JSON key mismatches (`chunks` vs `sections`, `course_id` vs `id`) so course lessons actually feed RAG answers.
    - _Why SkillSphere needs it:_ Today, even with an OpenAI key set, 8 of the 9 AI endpoints return fixed rule-based templates, AI Tutor drops chat history, and if `apps/ai-service` is down, Node returns HTTP `503 AI_SERVICE_UNAVAILABLE`.
    - _What you need to configure:_ Fund an OpenAI/compatible `AI_API_KEY`, run Python `apps/ai-service` alongside the Node API, and ask engineering to finish LLM prompts + fix the two JSON field mismatches.
    - _Costs money?_ **Yes** (pay-as-you-go AI API token usage + small container to host `apps/ai-service`).
    - _Required before launch?_ **Recommended before launch** (required if marketing live AI roadmaps/explanations at launch).
  - **Redis AI Cache (Instead of In-Memory Map)**:
    - _What it does:_ Stores AI explanation/recommendation cache cleanly in Redis instead of single-server memory (`Map`).
    - _Why SkillSphere needs it:_ Multi-server deployments won't duplicate paid AI API calls.
    - _Costs money?_ Covered if provisioning managed Redis (often free starter tier on Upstash).
    - _Required before launch?_ Post-launch / multi-instance scaling.

---

### 5. Production File Storage & Upload Security

- **Verified working**
  - Strict 5 MB (thumbnails/verification docs) and 25 MB (lesson media) size limits, magic-byte inspection (`PDF`, `PNG`, `JPEG`, `WEBP`, `MP4`), UUID filenames, path-traversal protection, private teacher doc & enrolled lesson streaming (`Range 206`), and `nosniff` headers (`apps/api/src/utils/documentStorage.ts`).
- **Not implemented (Critical for Container / Multi-Server Hosting)**
  - **Cloud Object Storage (S3 / Cloudflare R2) & Writable Container Volume**:
    - _What it does:_ Uploads course videos, PDFs, thumbnails, and teacher documents to durable cloud storage instead of local disk (`apps/api/src/app.ts` hardcodes `LocalPrivateDocumentStorage` and `LocalCourseMediaStorage`). Also fixes an `EACCES` permission error in `apps/api/Dockerfile` (runs as non-root `USER skillsphere` in root-owned `/app` without creating `/app/storage`) and cleans up orphaned files when replacing Owner Studio thumbnails.
    - _Why SkillSphere needs it:_ Cloud containers wipe local disk on every deploy/restart — meaning uploaded courses and teacher IDs would disappear on redeploy unless stored in S3/R2 or a persistent mounted volume. Also stops loading full 25 MB videos into Node RAM.
    - _What you need to configure:_ Either (a) create a **Cloudflare R2** or **AWS S3** bucket + API keys and wire the `DocumentStorageProvider` adapter, OR (b) deploy on a single VPS with a persistent writable volume mounted at `/app/storage`.
    - _Costs money?_ **Cloudflare R2 has a 10 GB free tier** (~$0.015/GB/month beyond that); AWS S3 is pay-per-GB.
    - _Required before launch?_ **Yes** (if deploying with Docker/cloud platforms; VPS with persistent volume works short-term).

---

### 6. MFA, Session Security, Rate Limiting & Authorization

- **Verified working**
  - RFC 6238 TOTP 2FA (`AES-256-GCM` encrypted secrets), single-use backup codes (HMAC-SHA256), Argon2id password hashing, 5-attempt lockout (15m), 15m JWT access tokens + 7d rotating HTTP-only `SameSite=lax` refresh cookies with family reuse detection, Helmet CSP/HSTS/X-Frame-Options, strict CORS allowlist (rejects `*`), `$`/`.` sanitization, and verified Owner/Admin/Teacher/Student RBAC boundaries.
- **Not implemented (Important Pre-Launch Fixes)**
  - **Production Secret Guards for Non-JWT Secrets (`env.ts` & Python `config.py`)**:
    - _What it does:_ Blocks API/AI startup in `NODE_ENV=production` if `AI_SERVICE_INTERNAL_SECRET`, `LIVE_VIDEO_ROOM_SECRET`, `PAYMENT_KEY_SECRET`, or `PAYMENT_WEBHOOK_SECRET` still hold `dev_only_*` defaults.
    - _Why SkillSphere needs it:_ Prevents accidentally running production with publicly visible repository fallback secrets.
    - _What you need to configure:_ Generate unique 32+ character random secrets in your hosting dashboard; add startup validation in `env.ts` and `config.py`.
    - _Costs money?_ No.
    - _Required before launch?_ **Yes — Launch Blocker**.
  - **Independent MFA Encryption Key & `setupMfa` Backup Code Fix**:
    - _What it does:_ Separates `TOTP_ENCRYPTION_KEY` from `JWT_ACCESS_SECRET`/`SESSION_SECRET` (`totp.ts` currently derives MFA encryption from both, so rotating JWT secrets would lock out users with 2FA enabled), and fixes `auth.service.ts` where `setupMfa()` displays one set of backup codes while `enableMfa()` saves a different set (`enableMfa()` returns the real saved set, which UI should rely on cleanly).
    - _Why SkillSphere needs it:_ Safe secret rotation without locking out Founder/User 2FA accounts.
    - _Costs money?_ No.
    - _Required before launch?_ **Yes** (especially before enabling 2FA on production accounts).
  - **Redis-Backed Distributed Rate Limiting**:
    - _What it does:_ Connects `express-rate-limit` to `REDIS_URL` (`RATE_LIMIT_*` currently runs only in single-process memory).
    - _Why SkillSphere needs it:_ Needed if running 2+ API server instances behind a load balancer.
    - _Costs money?_ Upstash Redis has a free tier; managed Redis ~$10/mo+.
    - _Required before launch?_ Recommended (only strictly required if scaling to multiple API instances).

---

### 7. Database Backup & Restoration Procedures

- **Verified working**
  - `infrastructure/scripts/backup-db.mjs` and `restore-db.mjs` exist, plus `docs/DEPLOYMENT.md` §5 documents Atlas PITR retention & quarterly restore drills.
- **Not implemented (Important Data-Safety Gap)**
  - **Atlas Continuous Backups / BSON-Safe Backup Tooling**:
    - _What it does:_ Uses MongoDB Atlas Cloud Backups (PITR) or official `mongodump`/`mongorestore` instead of `backup-db.mjs` / `restore-db.mjs` (which currently use `JSON.stringify` / `JSON.parse`, turning `ObjectId` and `Date` fields into strings — breaking references and TTL expiry indexes upon restore — and store unencrypted plaintext user/session exports in `infrastructure/backups/`, which is not yet in `.gitignore`).
    - _Why SkillSphere needs it:_ If accidental deletion or bad migration happens in production, broken backups mean unrecoverable student progress, payments, and certificates.
    - _What you need to configure:_ Enable **MongoDB Atlas Cloud Backups / Continuous PITR** (and never rely on plain-JSON `restore-db.mjs` for production recovery).
    - _Costs money?_ **Yes** — Atlas PITR requires an `M10+` cluster (~$57+/month). On free/shared tiers, schedule encrypted `mongodump --archive` scripts to private cloud storage.
    - _Required before launch?_ **Yes** (at least automated daily `mongodump` or Atlas snapshots).

---

### 8. Error Monitoring, Logging & Production Health Checks

- **Verified working**
  - Structured Pino HTTP/API logs with `X-Request-Id` tracing and sensitive header/secret redaction, consistent `ApiErrorResponse` formatting (no stack leaks in production), and `/api/v1/health`, `/api/v1/health/database`, `/api/v1/health/ready`, and AI `/health` endpoints.
- **Not implemented**
  - **Production Error Tracking (Sentry) & Uptime Alerts**:
    - _What it does:_ Captures real-time backend crashes (`errorHandler.ts` omits `err.stack` and `server.ts` has no `unhandledRejection` handler) and silent React crashes (`ErrorBoundary.tsx` stops logging in production) and sends instant alerts to your email/Slack.
    - _Why SkillSphere needs it:_ Without error tracking, users hitting a bug see a blank error screen while you have no visibility into what broke.
    - _What you need to configure:_ Create a **Sentry** account (and Better Stack / UptimeRobot pointing at `/api/v1/health/ready`) and wire `@sentry/node` + `@sentry/react`.
    - _Costs money?_ **Free developer tiers** exist on Sentry and UptimeRobot for early traffic.
    - _Required before launch?_ **Strongly recommended before launch**.

---

### 9. Privacy Policy, Terms of Service & Launch Compliance

- **Verified working**
  - Public legal & support routes render cleanly: `/terms`, `/privacy`, `/refund-policy`, `/teacher-agreement`, `/copyright-policy`, `/institutional`, `/faq`, and `/contact` (which stores inquiries in MongoDB `contactSubmissions` and notifies Owner/Admin). Dynamic per-route SEO titles/descriptions (`PageMeta.tsx`) work.
- **Not implemented / Incomplete (Launch Blockers)**
  - **Real Legal Details, Clean Support Emails, Removal of Sandbox Copy, Cookie Notice & Favicons**:
    - _What it does:_ Replaces `.example` support emails (`support@skillsphere-ai.example` / `support@skillsphere.example`), removes `"Sandbox Billing Active"` / `"proposed freemium pricing"` copy from public pages, adds your company/founder legal entity name, registered address, governing law, and grievance contact to `/terms` & `/privacy`, adds a `/cookie-policy` + cookie consent banner, restores browser favicons (`apps/web/public/`), and adds `robots.txt`, `sitemap.xml`, and social `og:image` tags.
    - _Why SkillSphere needs it:_ Students, teachers, payment gateways (Razorpay/Stripe KYC verification explicitly checks live Terms, Privacy, Refund, real Contact email, and non-demo pricing), and browsers expect real legal & brand polish.
    - _What you need to configure:_ Provide your legal business/operator details, real `support@` domain email, finalize your logo/favicon files, and confirm legal policy text.
    - _Costs money?_ Domain email (e.g., Zoho Mail / Google Workspace ~\$0–\$6/user/mo). Legal review optional.
    - _Required before launch?_ **Yes — Launch Blocker** (especially before payment gateway KYC approval).

---

### 10. Deployment Configuration for Frontend & Backend

- **Verified working**
  - `.github/workflows/ci.yml` verifies secret scanning, builds, typecheck, lint, formatting, unit/integration tests, Playwright E2E, and Python `pytest` on every push/PR to `main`/`develop`.
  - Non-root multi-stage Dockerfiles exist for `apps/web` (Nginx unprivileged `8080`), `apps/api` (Node 22 `4000`), and `apps/ai-service` (Python 3.13 `8000`).
- **Not implemented / Incomplete**
  - **Production Hosting, HTTPS Edge Proxy, Lockfile Enforcement & Frontend API URL Fix**:
    - _What it does:_ Provisions actual cloud servers/PaaS, configures HTTPS (`TLS 1.3`) + reverse proxy routing (`/api/v1` and `/socket.io` are not in `web.nginx.conf` yet), ensures Docker builds use `pnpm-lock.yaml` (`--frozen-lockfile` instead of `false`), fixes `webEnv`/`resolveSocketOrigin` so relative `/api/v1` works behind a same-domain proxy (today it silently falls back to `http://localhost:4000` if `VITE_API_URL` isn't an absolute `https://` URL), and points API container `HEALTHCHECK` to `/api/v1/health/ready`.
    - _Why SkillSphere needs it:_ Local `docker-compose.yml` is development-only and won't route browser WebSockets/APIs securely over HTTPS in production.
    - _What you need to configure:_ Purchase domain, choose hosting (e.g., Vercel/Cloudflare Pages for web; Render/Railway/Fly/AWS/VPS for API & AI), set production env vars cleanly, and run a staging smoke test.
    - _Costs money?_ **Yes** (~$10–$30/month for starter cloud hosting + ~\$10–\$15/year domain; Atlas/Redis/R2 have free or low-cost starter tiers).
    - _Required before launch?_ **Yes — Launch Blocker**.
