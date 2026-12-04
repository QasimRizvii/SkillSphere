# Security Foundation — SkillSphere AI

## 1. Secret Management

- All secrets (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SESSION_SECRET`, `AI_API_KEY`) are injected via environment variables and validated at startup (`apps/api/src/config/env.ts` rejects placeholder secrets outside `NODE_ENV=test`).
- `.env` and `.env.*` (except `.env.example`) plus key/certificate files are excluded via `.gitignore`.
- `infrastructure/scripts/secret-scan.mjs` scans workspace files for common secret/credential patterns.
- Pino logger redacts sensitive headers (`authorization`, `cookie`, `x-api-key`) and fields (`password`, `passwordHash`, `currentPassword`, `newPassword`, `token`, `refreshToken`, `refreshTokenHash`, `tokenHash`, `secret`, `apiKey`, `MONGODB_URI`, `JWT_*`, `SESSION_SECRET`).

## 2. HTTP & Application Hardening

- **Security Headers:** `helmet()` enabled; `X-Powered-By` disabled.
- **CORS:** Strict origin allowlist parsed from `CORS_ORIGINS` with `credentials: true` for HTTP-only refresh cookies; disallowed browser origins receive `403 CORS_FORBIDDEN`.
- **Request Size Limits:** `express.json` and `express.urlencoded` enforce configurable `BODY_LIMIT` (`1mb` default).
- **Rate Limiting:** Global `/api/v1` rate limiting plus tighter `authRateLimiter` (`AUTH_RATE_LIMIT_MAX_REQUESTS`, default `20` per window) on auth endpoints.
- **Safe Error Handling:** Production mode (`NODE_ENV=production`) suppresses internal error messages and stack traces on `500` responses.
- **Request Correlation:** `X-Request-Id` header attached to every response and structured log entry.

## 3. Authentication, Sessions & Token Protection (Implemented in M2)

- **Password Hashing:** Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`) via `argon2`; plaintext passwords are never stored or logged.
- **Brute-Force Protection:** 5 consecutive failed logins trigger a 15-minute account lockout (`429 ACCOUNT_LOCKED`), layered on top of IP rate limiting and dummy hash verification to reduce timing differences.
- **JWT Access Tokens:** Short-lived (`15m` default), HS256-signed with `JWT_ACCESS_SECRET`, `iss: "skillsphere-api"`, `aud: "skillsphere-web"`. Stored strictly in client memory (`useAuthStore`), never in `localStorage`.
- **Rotating HTTP-Only Refresh Cookies:** Stored in `skillsphere_refresh_token` (`httpOnly: true`, `sameSite: "lax"`, `secure: true` in production, scoped `path: "/api/v1/auth"`). Only an HMAC-SHA256 hash (`SESSION_SECRET`) is persisted in `sessions`.
- **Reuse Detection & Revocation:** Presenting an already-rotated or revoked refresh token invalidates the entire session `familyId`. Logout, password change, and password reset revoke affected sessions immediately, and `requireAuth` checks live session revocation status on every protected API call.
- **Single-Use Verification & Reset Tokens:** `email_verification` (`24h`) and `password_reset` (`30m`) tokens are cryptographically random 32-byte values stored strictly as HMAC-SHA256 hashes in `authTokens`, invalidated upon use or replacement, and never leaked in HTTP responses or logs.

## 4. Input Validation & RBAC

- Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess`) across all workspaces.
- Strict `.strict()` Zod schemas in `@skillsphere/validation` reject unknown or privilege-escalation fields (`adminRole`, `capabilities`, `teacherStatus`, `isEmailVerified`) on registration and profile updates.
- Capability-based RBAC (`requireCapability("learner" | "teacher")`) and isolated admin authorization (`requireAdmin()`). Public registration grants `{ learner: true, teacher: false }` and `adminRole: "none"` only.

## 5. Teacher Onboarding, Document Uploads & Admin Review Isolation (Implemented in M3)

- **Email Verification Prerequisite:** Unverified accounts cannot create drafts, upload documents, or submit teacher applications (`403 EMAIL_NOT_VERIFIED`).
- **Dual-Capability Gatekeeping:** `User.capabilities.teacher` remains `false` through draft, submission, under-review, `changes_requested`, and rejection states. Only an authorized admin (`admin` or `super_admin`) executing `approve` grants `capabilities.teacher = true` and creates `teacherProfiles` while keeping `capabilities.learner = true`.
- **Private Document Storage & Magic-Byte Validation:** Uploaded files are processed via memory Multer buffer limits (`5 MB`, max `5` files per application), inspected via magic-byte signatures (`%PDF`, PNG header, JPEG SOI), filename-sanitized, and stored with UUID keys inside `apps/api/storage/teacher-documents` (outside `apps/web/public/` and Git-ignored).
- **IDOR Prevention & Safe Downloads:** `/api/v1/teacher-applications/:id/documents/:documentId` enforces owner-or-admin checks (`403 FORBIDDEN` otherwise) and sets `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and `Cache-Control: private, no-store`.
- **Audit Trail:** Application creation, edits, document uploads/removals, submissions, and admin review actions are recorded in `auditLogs`.

## 6. Course Authoring, Moderation & Media Privacy (Implemented in M4)

- **Teacher Capability & Ownership (IDOR) Guard:** Course creation, metadata updates, curriculum edits, thumbnail uploads, and review submissions enforce both `requireCapability("teacher")` (`teacherStatus === "approved"`) and strict owner verification (`course.teacherId === req.auth.userId`).
- **Publication Moderation Gate:** Teachers cannot directly publish courses; courses transition through `draft` -> `pending_review` -> `published | rejected | suspended` exclusively via `requireAdmin()` moderation endpoints with `auditLogs` persistence.
- **Public Catalog Isolation & Private Media Protection:** Public catalog/detail routes (`GET /api/v1/courses`, `GET /api/v1/courses/:slugOrId`, `GET /api/v1/courses/thumbnails/:storageKey`) filter strictly to `status === "published"`, strip `mediaAssetKey` (`null`) on all non-preview lessons (`isFreePreview === false`), validate thumbnails with magic-byte checks (`PNG`/`JPEG`/`WEBP`), and serve approved thumbnails with `X-Content-Type-Options: nosniff`.
- **Stat Integrity:** `.strict()` Zod schemas reject client-supplied `ratingAverage`, `ratingCount`, `enrollmentCount`, `status`, or `moderatedBy` fields during creation or updates.

## 7. Enrollment Gate, Server-Side Progress, Assessments & Certificates (Implemented in M5)

- **Enrollment & Media Access Gate:** Paid courses reject direct enrollment with `402 ENROLLMENT_PAYMENT_REQUIRED` until M8 checkout ships. Non-enrolled learners are blocked (`403 NOT_ENROLLED`) from the course player and private lesson media; unauthenticated requests are only permitted on lessons flagged `isFreePreview: true` within `published` courses.
- **Server-Authoritative Progress & Quizzes:** `Enrollment.progressPercent`, completion status, and `Certificate` issuance are calculated strictly server-side. Learner quiz fetches strip `correctOptionIndex` and `explanation`, `markCompleted` on quiz lessons is blocked (`400 QUIZ_PASS_REQUIRED`) unless a passing attempt is recorded, and `maxAttempts` is enforced on the backend.
- **Privacy-Preserving Certificate Verification:** Public `GET /api/v1/certificates/verify/:certificateNumber` returns `CertificateVerificationDto` snapshots without exposing `userId`, `email`, or `enrollmentId`.

## 8. AI Service Isolation, Quotas & Prompt Security (Implemented in M6)

- **No Direct Browser-to-AI Access:** `apps/ai-service` internal endpoints (`/internal/v1/*`) require a matching `X-Internal-Service-Key` verified with constant-time comparison (`hmac.compare_digest`). All client requests authenticate against `apps/api` (`requireAuth` + `requireCapability`), which enforces enrollment/teacher-ownership checks before forwarding sanitized course curriculum excerpts.
- **Zero Hardcoded Secrets/Models & Graceful Fallback:** LLM provider (`AI_PROVIDER`), model (`AI_MODEL`), endpoint (`AI_PROVIDER_BASE_URL`), and credentials (`AI_API_KEY`) are loaded strictly from validated environment settings, falling back deterministically to `FallbackDeterministicProvider` when unconfigured and returning `503 AI_SERVICE_UNAVAILABLE` cleanly on upstream failure.
- **Quota & Rate Enforcement:** Dedicated `aiRateLimiter` (`20 req/min` per IP) plus server-side tier caps tracked in `aiInteractions` (`free`: `10 req/day`, `15,000 tokens/day`, `120 req/month`; `pro`: `60 req/day`, `120,000 tokens/day`, `1,200 req/month`), returning `429 AI_QUOTA_EXCEEDED` on overflow while serving TTL-cached hits (`topics/explain`, `recommendations`, `insights`) at zero quota/token cost.
- **Prompt Injection Defense & Quiz Answer Protection:** User text is stripped of control characters, length-bounded, and wrapped inside structured `<learner_input>` delimiters with explicit instruction-isolation preambles. `assessments/assist` `hint` mode never transmits `correctOptionIndex` or `explanation` to the AI layer, and `explain_mistake` requires a recorded submission (`403 ATTEMPT_REQUIRED` otherwise).

## 9. Live Sessions, Socket.IO Isolation & Community Moderation (Implemented in M7)

- **Meeting Join-Link Protection:** `LiveSession.joinUrl` is marked `select: false` and stripped from public `GET /api/v1/live-sessions` listings. Only the hosting teacher or an actively registered user receives a time-limited HMAC-SHA256 signed `joinUrl` via `POST /api/v1/live-sessions/:sessionId/join` (`403 NOT_REGISTERED` otherwise), and `enrolled_only` classes verify active course enrollment (`403 NOT_ENROLLED`).
- **Socket.IO Authentication & Room Scoping:** Socket handshakes validate the JWT access token (`verifyAccessToken`), active `Session` record, and active user status, disconnecting unauthenticated sockets cleanly. Explicit `conversation:join`, `live:join`, and `course:join` handlers enforce participant, registrant, and enrollment authorization before joining rooms, backed by sliding-window per-socket event rate limiting (`30 events / 10s`) and strict Zod validation.
- **Verified Reviews & Moderation Audit Trail:** Course reviews require an active enrollment in that course (`403 NOT_ENROLLED`). Administrator actions (`hide_target`, `resolve`, `dismiss`) on reported reviews, discussions, and messages recalculate affected course ratings atomically and log every decision to `auditLogs`.

## 10. Payments, Subscriptions, Webhooks & Financial Integrity (Implemented in M8)

- **Zero-Trust Server-Side Pricing:** Strict `.strict()` validation rejects client-supplied amounts, discounts, or commission rates. Checkout totals, Pro plan fees, and teacher commission splits are computed exclusively server-side from `Course` and `BillingSettings` records.
- **Cryptographic Verification & Entitlement Isolation:** Sandbox/Razorpay/Stripe integrations default to `sandbox` mode cleanly without live payment activation. Course `Enrollment` and `User.subscriptionTier = "pro"` are granted strictly after HMAC-SHA256 callback signature verification or verified `POST /api/v1/webhooks/payments` capture.
- **Webhook Idempotency & Refund Reversal:** Webhook handlers validate `x-payment-signature` / `x-razorpay-signature` over `req.rawBody` via `crypto.timingSafeEqual` (`401 INVALID_WEBHOOK_SIGNATURE` on mismatch) and deduplicate repeated `eventId` deliveries using `Payment.processedEventIds`. Refunds atomically revoke `Enrollment` (`ENROLLMENT_REVOKED`), downgrade refunded Pro subscriptions to `"free"`, reverse net teacher balances, and enforce `amount <= availableBalance` on payouts with `auditLogs` trails.

## 11. Production Security Hardening & Readiness (Implemented in M9)

- **Hardened HTTP Headers (`apps/api/src/app.ts`):** Explicit `helmet` directives configure `Content-Security-Policy` (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), `Strict-Transport-Security` in production (`max-age=31536000; includeSubDomains`), `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, and `X-Frame-Options: DENY`.
- **Wildcard CORS Prevention (`apps/api/src/config/cors.ts`, `env.ts`):** Startup environment validation and `parseCorsOrigins` explicitly reject `*` in `CORS_ORIGINS` when `credentials: true` is active.
- **NoSQL Injection & Prototype-Pollution Guard (`apps/api/src/middleware/sanitizeInput.ts`):** `sanitizeMongoInput` recursively removes keys beginning with `$`, keys containing `.`, and `__proto__`/`constructor`/`prototype` across `req.body`, `req.query`, and `req.params` before route validation.
- **Readiness & Clean Graceful Drain (`health.routes.ts`, `server.ts`):** `GET /api/v1/health/ready` reports real MongoDB connectivity (`503 READINESS_UNAVAILABLE` when disconnected) and AI sidecar probe status. `SIGINT`/`SIGTERM` handlers close Socket.IO connections, HTTP keep-alive servers, and Mongoose pools cleanly.
- **Secret Scan Gate (`infrastructure/scripts/secret-scan.mjs`):** Verifies zero hardcoded secrets or leaked private keys across all source, test, infra, doc, and template files (`.env.example` placeholder tokens distinguished safely; gitignored local `.env` files skipped only when confirmed untracked in Git).
