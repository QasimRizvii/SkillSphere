# SkillSphere — Founder Launch Checklist

> **How to use this checklist:** Work top-to-bottom from **P0 (Must Fix Before Public Launch)** to **P1** and **P2**. Do **not** activate real payments (`PAYMENT_PROVIDER=razorpay` or `stripe`) until every P0 item is checked off and verified in staging.

---

## P0 — Launch Blockers (Must Complete Before Any Real User Signs Up)

### 1. Real Email Service (Verification & Password Reset)

- **Status:** **Not implemented** + **Requires founder action**
- **What it does:** Sends real emails with verification links, password reset links, and teacher review updates.
- **Why SkillSphere needs it:** Today `auth.mailer.ts` only logs email metadata to server logs. Without real emails, users cannot verify their email address, reset a forgotten password, or apply as teachers.
- **What you need to configure:** Create an account on Resend, Postmark, SendGrid, or AWS SES, verify DNS records (`SPF`/`DKIM`) for your domain, generate an API/SMTP key, and wire the real email adapter (plus add a "Resend Verification Email" button to the UI).
- **Costs money?** Free starter tiers available (100–3,000 emails/mo); ~\$15–\$25/mo as volume grows.
- **Required before launch?** **Yes**.

### 2. Cloud Hosting, Custom Domain, HTTPS & Deployment Fixes

- **Status:** **Not implemented** (hosting & edge HTTPS) / **Verified working** (Dockerfiles & CI) + **Requires founder action**
- **What it does:** Hosts `apps/web`, `apps/api`, and optionally `apps/ai-service` on live HTTPS servers behind a custom domain with `TLS 1.3` and WebSocket (`/socket.io`) routing.
- **Why SkillSphere needs it:** Local servers only run on your computer (`localhost`). Live users need a fast, encrypted public URL (`https://...`), reproducible builds (`pnpm-lock.yaml` in Docker), fail-fast DB startup, and proper `VITE_API_URL` + Socket.IO proxy configuration.
- **What you need to configure:** Buy your domain, choose hosting (e.g., Cloudflare Pages/Vercel for web + Render/Railway/Fly/VPS for API & AI), set `VITE_API_URL`, `WEB_URL`, `API_URL`, and explicit `CORS_ORIGINS` (`https://yourdomain.com`), fix container `/api/v1/health/ready` healthcheck, and run staging smoke tests.
- **Costs money?** **Yes** (~\$10–\$15/year domain + ~\$10–\$30/mo starter cloud hosting).
- **Required before launch?** **Yes**.

### 3. MongoDB Atlas Production Access, Migration & Safe Backups

- **Status:** **Implemented but not tested with a real production service** (cloud URI) / **Not implemented** (BSON-safe CLI & `db:migrate:prod`) + **Requires founder action**
- **What it does:** Connects the live API to MongoDB Atlas, runs schema migrations cleanly, and takes automatic recoverable database backups.
- **Why SkillSphere needs it:** Atlas currently rejects connections from unwhitelisted IPs (`SSL alert number 80`). Additionally, the helper `backup-db.mjs`/`restore-db.mjs` scripts use plain JSON (which breaks MongoDB IDs/dates on restore) and `apps/api/Dockerfile` lacks a compiled `db:migrate:prod` command.
- **What you need to configure:** Whitelist your server IP in **MongoDB Atlas → Network Access**, enable **Atlas Continuous Backups (PITR)** on a production cluster (or scheduled `mongodump`), add `db:migrate:prod`, and verify `/api/v1/health/ready` returns `200`.
- **Costs money?** Atlas has a free tier (`M0`) for testing; production **Continuous Cloud Backups (`M10+`) cost ~\$57+/month**.
- **Required before launch?** **Yes**.

### 4. Production Secret Hardening & Independent MFA Encryption Key

- **Status:** **Verified working** (Argon2, JWT, TOTP core) / **Not implemented** (prod guard blocking `dev_only_*` internal defaults & separate `TOTP_ENCRYPTION_KEY`) + **Requires founder action**
- **What it does:** Prevents the server or Python AI sidecar from booting in `NODE_ENV=production` with repository `dev_only_*` secret defaults, separates MFA secret encryption from JWT secrets, and fixes `setupMfa` vs `enableMfa` backup-code alignment.
- **Why SkillSphere needs it:** Ensures nobody can forge internal AI/video/webhook calls using public default secrets and ensures future JWT secret rotations never break user 2FA logins.
- **What you need to configure:** Generate strong unique 32+ character secrets in your hosting secret manager (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SESSION_SECRET`, `AI_SERVICE_INTERNAL_SECRET`, `LIVE_VIDEO_ROOM_SECRET`, `TOTP_ENCRYPTION_KEY`) and enforce startup validation in `env.ts` / `config.py`.
- **Costs money?** No.
- **Required before launch?** **Yes**.

### 5. Persistent / Cloud File Storage (S3 or Cloudflare R2)

- **Status:** **Verified working** (upload security & magic-byte validation on local disk) / **Not implemented** (S3/R2 adapter & container storage mount) + **Requires founder action**
- **What it does:** Saves course thumbnails, lesson videos/PDFs, and teacher verification documents safely in cloud object storage instead of temporary container disk (and avoids `EACCES` permissions errors in `apps/api/Dockerfile`).
- **Why SkillSphere needs it:** Cloud containers erase local disk files every time you deploy an update. Without cloud storage or a persistent mounted disk, uploaded courses and teacher KYC files will be lost.
- **What you need to configure:** Create a **Cloudflare R2** or **AWS S3** bucket and wire a cloud `DocumentStorageProvider` (or use a persistent VPS volume for single-server launch).
- **Costs money?** Cloudflare R2 includes **10 GB free/month** (~\$0.015/GB thereafter).
- **Required before launch?** **Yes**.

### 6. Legal Pages, Real Support Email & Sandbox Copy Removal

- **Status:** **Verified working** (legal & contact routes live) / **Not implemented** (legal entity details, cookie consent, favicons, SEO files, copy cleanup) + **Requires founder action**
- **What it does:** Updates `/terms`, `/privacy`, `/refund-policy`, `/contact`, and footer copy with your real legal business name, address, jurisdiction, real `support@yourdomain.com` email, cookie notice banner, `favicon` icons (`apps/web/public/`), `robots.txt`, and `sitemap.xml`, and removes `"Sandbox Billing Active"` / `.example` placeholders.
- **Why SkillSphere needs it:** Required for user trust, privacy compliance, and passing payment processor (Razorpay/Stripe) KYC review.
- **What you need to configure:** Supply business legal info, domain support email, finalized logo/favicon files, and approve updated policy pages.
- **Costs money?** Domain inbox only (~\$0–\$6/month).
- **Required before launch?** **Yes**.

### 7. Live Payments (Razorpay / Stripe) — _Required Only If Selling Paid Courses/Pro at Launch_

- **Status:** **Verified working** (sandbox ledger) / **Implemented but not tested with a real production service** (order HTTP calls) / **Not implemented** (live checkout UI, Stripe/Razorpay webhooks, live refund API calls, prod sandbox guard) + **Requires founder action**
- **What it does:** Processes real credit/debit cards & UPI via Razorpay or Stripe, handles real webhook confirmations, issues real refunds through the gateway API, and prevents `PAYMENT_PROVIDER=sandbox` from running in production.
- **Why SkillSphere needs it:** Today `CheckoutModal.tsx` only displays sandbox simulation buttons and cannot charge real money.
- **What you need to configure:** Register merchant KYC with Razorpay/Stripe, wire live frontend checkout + webhook handlers + live refund APIs, test in gateway Test Mode, then approve switching `PAYMENT_PROVIDER` to live mode.
- **Costs money?** **~2%–3% per successful transaction** (no monthly minimum on standard plans).
- **Required before launch?** **Yes if launching paid plans/courses** (can stay paused in free-only launch, provided paid checkout is disabled).

---

## P1 — Strongly Recommended Before Launch

### 8. Live AI LLM Upgrades & Field Mismatches

- **Status:** **Verified working** (quotas, dynamic Owner overrides, health checks) / **Implemented but not tested with a real production service** (Tutor HTTP LLM call) / **Not implemented** (LLM prompts for other 8 AI endpoints, chat `history`, `chunks`/`sections` & `course_id`/`id` fixes, fallback resilience) + **Requires founder action**
- **What it does:** Upgrades Topic Explainer, Roadmaps, Quiz Gen, Recommendations, and Insights from static templates to live AI responses, fixes lesson context & course recommendation payload keys, and prevents `503` errors if `apps/ai-service` restarts.
- **Why SkillSphere needs it:** Delivers true AI quality across all AI Hub tabs, not just Tutor Chat.
- **What you need to configure:** Fund an `AI_API_KEY` (e.g., OpenAI) with monthly spend caps and deploy `apps/ai-service`.
- **Costs money?** **Yes** (pay-as-you-go API token cost + small Python service host).
- **Required before launch?** **Recommended** (or mark AI beta until enabled).

### 9. Error Tracking (Sentry), Uptime Alerts & Server Crash Logging

- **Status:** **Verified working** (Pino JSON logs + `/health/ready`) / **Not implemented** (Sentry SDKs, `err.stack` logging, `unhandledRejection` handlers, production `ErrorBoundary` reporting) + **Requires founder action**
- **What it does:** Alerts you instantly whenever a backend crash or React page error happens for a user in production.
- **Why SkillSphere needs it:** Lets you catch and fix live production issues before customers complain.
- **What you need to configure:** Create free accounts on Sentry and UptimeRobot/Better Stack, wire DSN keys into `apps/api` and `apps/web`, and monitor `/api/v1/health/ready`.
- **Costs money?** Free starter plans available.
- **Required before launch?** **Recommended**.

---

## P2 — Post-Launch Scaling & Enhancements

### 10. Distributed Redis Rate Limiting & AI Cache

- **Status:** **Verified working** (single-process in-memory limits & cache) / **Not implemented** (`REDIS_URL` wired into `express-rate-limit` & `AiService`) + **Requires founder action**
- **What it does:** Shares rate limits and cached AI answers across multiple backend servers.
- **Why SkillSphere needs it:** Prevents rate-limit bypasses and duplicate AI costs once traffic requires 2+ backend containers.
- **What you need to configure:** Provision Redis (e.g., Upstash free tier or managed Redis ~\$10+/mo) and wire `rate-limit-redis` + Redis client.
- **Costs money?** Free starter tier available.
- **Required before launch?** **Post-launch** (safe on 1 server at initial launch).

### 11. Commercial Live Video SDK & Automated Teacher Payout Transfers

- **Status:** **Verified working** (live class scheduling, seat reservation, attendance, manual teacher payout ledger) / **Not implemented** (LiveKit/Daily/Zoom room API provisioning, automated RazorpayX / Stripe Connect bank payouts) + **Requires founder action**
- **What it does:** Automatically creates private authenticated video rooms and sends automated bank/UPI transfers when teachers withdraw earnings.
- **Why SkillSphere needs it:** Today live classes use configurable meeting links and teacher payouts are recorded manually by Admin/Owner.
- **What you need to configure:** Pick a video provider (Daily/LiveKit/Zoom) and/or automated payout platform once instructor volume grows.
- **Costs money?** Pay-per-minute video usage / payout transfer fees.
- **Required before launch?** **Post-launch**.

---

## Quick Verification Before Switching On Production Traffic

- [ ] `pnpm typecheck && pnpm lint && pnpm format:check && pnpm build && pnpm test && pnpm test:e2e` all pass after final launch edits
- [ ] `node infrastructure/scripts/secret-scan.mjs` exits `0` and `.env` is confirmed gitignored
- [ ] Founder Owner account bootstrapped on production DB (`pnpm --filter @skillsphere/api bootstrap:owner` or compiled equivalent) + **2FA enabled & backup codes saved offline**
- [ ] `/api/v1/health/ready` returns `200` on production URL over `HTTPS`
- [ ] One real end-to-end smoke test completed on staging/production (signup email received, course published, student enrolled, certificate downloaded, `/owner` accessible only by Owner)

See [PRODUCTION_READINESS.md](./PRODUCTION_READINESS.md) for the technical audit behind every checklist item and [FOUNDER_ACCEPTANCE_TEST.md](./FOUNDER_ACCEPTANCE_TEST.md) for the live step-by-step demonstration results.
