# SkillSphere — Founder Launch Checklist

> **How to use this checklist:** Work top-to-bottom from **P0 (Must Complete Before Any Public User Signs Up)** to **P1** and **P2**. Do **not** switch `PAYMENT_PROVIDER` away from `sandbox` until real payment webhooks, live checkout, and refunds are verified end-to-end in gateway test mode.

---

## Completed Foundation Milestones (Verified in Code & Tests)

- [x] **Centralized Admin Panel & CMS (`/admin`)** — Unified RBAC via `requireAdmin()` & `requirePermission(...)`, Overview KPIs + charts (live vs sandbox revenue separated), Teacher Queue & custom commissions, Course Studio/Create/Preview/Publish/Suspend/Restore/Delete & discounts/coupons, User governance + session/enrollment revocation, Certificate Issuance/Revocation/Restore, Feature Flags, AI Usage & Custom Limits, Marketing Campaigns & Broadcasts, CMS Draft/Publish/Preview & SEO, Maintenance Mode, Security Audit Logs & System Health.
- [x] **Role-Aware Auth & Sticky Navigation** — Distinct Student vs Teacher cards on `/login` & `/register` (strictly server-verified roles), `GuestOnlyRoute` redirect fix, role-tailored `Navbar` (Guest / Student / Teacher / Admin) + mobile Notification Bell + outside-click/`Escape` handling.
- [x] **Profile Photo Upload, Multi-Language UI (`en`/`hi`/`es`), Timezones & Sessions** — PNG/JPEG/WEBP magic-byte upload, validated IANA timezone formatting across app dates, theme sync, working TOTP MFA backup-code generation on activation, `DELETE /auth/sessions/others`, parsed device summary, confirmation modals.
- [x] **AI Learning Engine Cross-Service Repair** — `chunks`/`sections`/`level` grounding, `course_id` roadmap & recommendation fix, all 9 OpenAI/Gemini-compatible prompts + multi-turn history, honest unconfigured provider errors (`503 AI_PROVIDER_NOT_CONFIGURED`), revoked-enrollment guard, single Insights quota charge, `/admin/ai/generate-quiz`, Tutor chat persistence & lesson isolation.

---

## P0 — Launch Blockers (Founder & Infra Action Required)

- [ ] **1. Connect Real Email Provider (`auth.mailer.ts`)**
  - Configure Resend, Postmark, SendGrid, or AWS SES, verify SPF/DKIM DNS records, and confirm signup verification & password reset links arrive in real inboxes.
- [ ] **2. Provision Cloud Hosting, Custom Domain & TLS Reverse Proxy**
  - Host `apps/web`, `apps/api`, and `apps/ai-service` behind `https://`, set `VITE_API_URL`, `WEB_URL`, `API_URL`, `CORS_ORIGINS`, proxy `/api/v1` and `/socket.io`, enforce `--frozen-lockfile`, and point healthchecks to `/api/v1/health/ready`.
- [ ] **3. MongoDB Atlas Production Access, Migrations & Continuous Backups**
  - Whitelist production server IPs in MongoDB Atlas Network Access, add compiled `db:migrate:prod` command in container image, and enable Atlas Continuous PITR Backups (`M10+`) or encrypted `mongodump` snapshots.
- [ ] **4. Enforce Production Secret Guards & `TOTP_ENCRYPTION_KEY`**
  - Generate unique 32+ character production values for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SESSION_SECRET`, `AI_SERVICE_INTERNAL_SECRET`, `LIVE_VIDEO_ROOM_SECRET`, and `TOTP_ENCRYPTION_KEY`, and fail startup in `NODE_ENV=production` if any `dev_only_*` default remains.
- [ ] **5. Move Uploads Off Local Container Disk (S3 or Cloudflare R2)**
  - Swap `LocalPrivateDocumentStorage` and `LocalCourseMediaStorage` (`apps/api/storage/`) to an S3 / R2 `DocumentStorageProvider` (or attach a persistent encrypted volume on single-server launch).
- [ ] **6. Legal Entity Details, Real Support Email & Sandbox Copy Removal**
  - Update `/terms`, `/privacy`, `/refund-policy`, `/contact`, and `PlatformSettings` with your legal entity name, jurisdiction, real `support@yourdomain.com`, cookie banner, and `robots.txt`/`sitemap.xml`.
- [ ] **7. Live Payments (Only If Selling Paid Courses / Pro Immediately)**
  - Complete merchant KYC with Razorpay or Stripe, wire live checkout SDK widgets, raw webhook verification (`PAYMENT_WEBHOOK_SECRET`), and live gateway refund calls before leaving `PAYMENT_PROVIDER=sandbox`.

---

## P1 — Strongly Recommended Before Launch

- [ ] **8. Configure Live AI Provider Keys in Production `.env`**
  - Set `AI_PROVIDER` (`openai`, `openai_compatible`, or `gemini`), `AI_MODEL`, funded `AI_API_KEY` (with billing spend caps), and verify live responses across Tutor, Roadmaps, Explainer, Insights, Recommendations, and Quiz Gen.
- [ ] **9. Error Tracking & Uptime Monitoring**
  - Wire Sentry (`@sentry/node` & `@sentry/react`) plus an uptime monitor pinging `/api/v1/health/ready` over HTTPS.

---

## P2 — Post-Launch Scaling

- [ ] **10. Distributed Redis Cache & Rate Limits (`REDIS_URL`)** — Required before scaling API horizontally across 2+ containers.
- [ ] **11. Commercial Live Video API & Automated Teacher Payouts** — Integrate Daily/LiveKit room provisioning and automated RazorpayX / Stripe Connect transfers as live class & payout volume grows.

---

## Final Pre-Traffic Verification Sign-Off

- [ ] `pnpm build:packages && pnpm typecheck && pnpm lint && pnpm format:check && pnpm build && pnpm test && pnpm test:e2e` + Python `pytest` all pass after final launch configuration edits.
- [ ] `node infrastructure/scripts/secret-scan.mjs` exits `0` and `.env` is gitignored.
- [ ] Primary Super Admin account created cleanly on production DB (`pnpm --filter @skillsphere/api run bootstrap:admin`) with **2FA active & backup codes saved offline**.
- [ ] Live smoke test completed on staging/production over `HTTPS`.
