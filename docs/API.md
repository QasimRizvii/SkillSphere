# API Specification — SkillSphere AI

## 1. API Versioning

All core backend HTTP endpoints are versioned under the `/api/v1` prefix (`API_V1_PREFIX` exported from `@skillsphere/api-contracts`).

## 2. Standard Response Envelope

All responses follow the `ApiResponse<TData, TMeta>` structure from `@skillsphere/shared-types`:

### Success Response

```json
{
  "success": true,
  "message": "SkillSphere AI API is healthy",
  "data": {},
  "timestamp": "2026-12-01T05:30:00.000Z",
  "requestId": "uuid"
}
```

### Error Response

```json
{
  "success": false,
  "message": "Route GET /api/v1/unknown not found",
  "data": null,
  "error": {
    "code": "ROUTE_NOT_FOUND",
    "message": "Route GET /api/v1/unknown not found",
    "details": []
  },
  "timestamp": "2026-12-01T05:30:00.000Z",
  "requestId": "uuid"
}
```

## 3. Health Endpoints (Implemented in M0)

### `GET /api/v1/health`

- **Purpose:** Reports live Express API runtime health.
- **Status Codes:** `200 OK`
- **Data:** `service`, `status`, `environment`, `version`, `uptimeSeconds`

### `GET /api/v1/health/database`

- **Purpose:** Performs a real MongoDB `ping()` when connected and reports connection state and latency.
- **Status Codes:**
  - `200 OK` when MongoDB is connected and ping succeeds (`status: "healthy"`)
  - `503 Service Unavailable` when MongoDB is disconnected or unreachable (`status: "unhealthy"`, `error.code: "DATABASE_UNAVAILABLE"`)

### Python AI Service (`apps/ai-service`) — `GET /health`

- **Purpose:** Reports FastAPI service runtime status and whether an external AI provider is configured (`ai_provider_configured`).
- **Status Codes:** `200 OK`

## 4. Authentication & User Management Endpoints (Implemented in M2)

### `/api/v1/auth`

| Method   | Path                               | Auth                          | Purpose                                                                                                                                                                                                                              |
| -------- | ---------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST`   | `/api/v1/auth/register`            | Public (rate-limited)         | Registers user (`learner: true`, `teacher: false`, `adminRole: "none"`), hashes password with Argon2id, dispatches email verification token, sets HTTP-only refresh cookie, returns short-lived JWT access token + sanitized `user`. |
| `POST`   | `/api/v1/auth/login`               | Public (rate-limited)         | Verifies credentials, enforces account lockout after 5 failed attempts, creates session, sets HTTP-only refresh cookie, returns JWT access token + `user`.                                                                           |
| `POST`   | `/api/v1/auth/refresh`             | Refresh Cookie (rate-limited) | Validates & rotates HTTP-only refresh cookie; detects token reuse and revokes compromised session family.                                                                                                                            |
| `POST`   | `/api/v1/auth/logout`              | Optional Bearer / Cookie      | Revokes current session and clears HTTP-only refresh cookie.                                                                                                                                                                         |
| `POST`   | `/api/v1/auth/logout-all`          | Bearer JWT                    | Revokes all active sessions for the authenticated user and clears refresh cookie.                                                                                                                                                    |
| `GET`    | `/api/v1/auth/me`                  | Bearer JWT                    | Returns current sanitized `user` profile.                                                                                                                                                                                            |
| `GET`    | `/api/v1/auth/sessions`            | Bearer JWT                    | Lists active non-revoked sessions for the authenticated user.                                                                                                                                                                        |
| `DELETE` | `/api/v1/auth/sessions/:sessionId` | Bearer JWT                    | Revokes a specific session owned by the authenticated user.                                                                                                                                                                          |
| `POST`   | `/api/v1/auth/verify-email`        | Public (rate-limited)         | Consumes single-use hashed email verification token and sets `isEmailVerified: true`.                                                                                                                                                |
| `POST`   | `/api/v1/auth/resend-verification` | Public (rate-limited)         | Issues a new verification token when unverified (generic `200` response prevents email enumeration).                                                                                                                                 |
| `POST`   | `/api/v1/auth/forgot-password`     | Public (rate-limited)         | Issues a 30-minute single-use password reset token when account is active (generic `200` response prevents email enumeration).                                                                                                       |
| `POST`   | `/api/v1/auth/reset-password`      | Public (rate-limited)         | Validates reset token, updates Argon2id password hash, marks token used, and revokes all active sessions.                                                                                                                            |

### `/api/v1/users`

| Method  | Path                               | Auth / RBAC                       | Purpose                                                                                                                                               |
| ------- | ---------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`   | `/api/v1/users/me`                 | Bearer JWT                        | Returns authenticated user's sanitized profile.                                                                                                       |
| `PATCH` | `/api/v1/users/me`                 | Bearer JWT                        | Updates allowed profile fields (`fullName`, `headline`, `bio`, `timezone`, `preferredLanguage`, `avatarUrl`). Strictly rejects privilege/role fields. |
| `POST`  | `/api/v1/users/me/change-password` | Bearer JWT                        | Verifies current password, updates Argon2id hash, and revokes other active sessions.                                                                  |
| `GET`   | `/api/v1/users/teacher-check`      | Bearer JWT + `teacher` capability | Verifies `capabilities.teacher` enforcement (`403 FORBIDDEN_CAPABILITY` otherwise).                                                                   |
| `GET`   | `/api/v1/users/admin-check`        | Bearer JWT + `admin` role         | Verifies isolated `adminRole` enforcement (`403 ADMIN_REQUIRED` otherwise).                                                                           |

### `/api/v1/teacher-applications` (Implemented in M3)

| Method   | Path                                                     | Auth / RBAC              | Purpose                                                                                              |
| -------- | -------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/v1/teacher-applications/me`                        | Bearer JWT               | Returns the authenticated user's teacher application (if any) and verified teacher profile (if any). |
| `PUT`    | `/api/v1/teacher-applications/me`                        | Bearer JWT (verified)    | Creates or updates draft/changes-requested teacher application details.                              |
| `POST`   | `/api/v1/teacher-applications/me/documents`              | Bearer JWT (verified)    | Uploads a verification document (`.pdf`, `.png`, `.jpg`/`.jpeg`, max 5 MB, max 5 docs).              |
| `DELETE` | `/api/v1/teacher-applications/me/documents/:documentId`  | Bearer JWT (verified)    | Removes an uploaded verification document while editable (`draft` or `changes_requested`).           |
| `POST`   | `/api/v1/teacher-applications/me/submit`                 | Bearer JWT (verified)    | Submits completed application (requires qualifications/experience and >= 1 document). Locks editing. |
| `GET`    | `/api/v1/teacher-applications/:id/documents/:documentId` | Bearer JWT (Owner/Admin) | Streams private verification document with `Content-Disposition: attachment` and `nosniff`.          |

### `/api/v1/teachers` (Implemented in M3)

| Method | Path                               | Auth / RBAC                       | Purpose                                                       |
| ------ | ---------------------------------- | --------------------------------- | ------------------------------------------------------------- |
| `GET`  | `/api/v1/teachers/me/profile`      | Bearer JWT + `teacher` capability | Returns the authenticated approved educator's profile record. |
| `GET`  | `/api/v1/teachers/:userId/profile` | Public                            | Returns a verified educator's public profile record.          |

### `/api/v1/admin/teacher-applications` (Implemented in M3)

| Method | Path                                            | Auth / RBAC               | Purpose                                                                                                         |
| ------ | ----------------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/admin/teacher-applications`            | Bearer JWT + `admin` role | Paginated, searchable, status-filtered list of teacher applications.                                            |
| `GET`  | `/api/v1/admin/teacher-applications/:id`        | Bearer JWT + `admin` role | Returns full teacher application detail and associated teacher profile (if approved).                           |
| `POST` | `/api/v1/admin/teacher-applications/:id/review` | Bearer JWT + `admin` role | Executes `start_review`, `approve`, `request_changes`, or `reject` with mandatory notes for feedback/rejection. |

### `/api/v1/categories` & `/api/v1/courses` (Implemented in M4)

| Method | Path                                     | Auth / RBAC | Purpose                                                                                                |
| ------ | ---------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------ |
| `GET`  | `/api/v1/categories`                     | Public      | Lists active taxonomy categories ordered by `displayOrder`.                                            |
| `GET`  | `/api/v1/courses`                        | Public      | Paginated search/filter across `published` courses only.                                               |
| `GET`  | `/api/v1/courses/:slugOrId`              | Public      | Returns published course details, instructor summary, reviews summary, and strips private lesson keys. |
| `GET`  | `/api/v1/courses/thumbnails/:storageKey` | Public      | Safely streams approved cover images (`nosniff`) exclusively for `published` courses.                  |
| `POST` | `/api/v1/courses/:courseId/report`       | Bearer JWT  | Submits a moderation report against a published course.                                                |

### `/api/v1/teacher/courses` (Implemented in M4)

| Method  | Path                                           | Auth / RBAC                       | Purpose                                                                      |
| ------- | ---------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------- |
| `GET`   | `/api/v1/teacher/courses`                      | Bearer JWT + `teacher` capability | Lists the authenticated educator's own courses across all statuses.          |
| `POST`  | `/api/v1/teacher/courses`                      | Bearer JWT + `teacher` capability | Creates a new course draft (validates pricing, category, strict schema).     |
| `GET`   | `/api/v1/teacher/courses/:courseId`            | Bearer JWT + `teacher` (owner)    | Inspects owned course details (`403 FORBIDDEN` for non-owners).              |
| `PATCH` | `/api/v1/teacher/courses/:courseId`            | Bearer JWT + `teacher` (owner)    | Updates metadata/pricing while `draft` or `rejected`.                        |
| `PUT`   | `/api/v1/teacher/courses/:courseId/curriculum` | Bearer JWT + `teacher` (owner)    | Replaces ordered sections and lessons while `draft` or `rejected`.           |
| `POST`  | `/api/v1/teacher/courses/:courseId/thumbnail`  | Bearer JWT + `teacher` (owner)    | Validates magic bytes (`PNG`/`JPEG`/`WEBP`, max 5 MB) and saves cover image. |
| `POST`  | `/api/v1/teacher/courses/:courseId/submit`     | Bearer JWT + `teacher` (owner)    | Verifies completeness (`>=1 section`, `>=1 lesson`) -> `pending_review`.     |

### `/api/v1/admin/categories`, `/api/v1/admin/courses`, & `/api/v1/admin/course-reports` (Implemented in M4)

| Method  | Path                                       | Auth / RBAC               | Purpose                                                                         |
| ------- | ------------------------------------------ | ------------------------- | ------------------------------------------------------------------------------- |
| `GET`   | `/api/v1/admin/categories`                 | Bearer JWT + `admin` role | Lists all categories (active & inactive).                                       |
| `POST`  | `/api/v1/admin/categories`                 | Bearer JWT + `admin` role | Creates a course category with audit logging.                                   |
| `PATCH` | `/api/v1/admin/categories/:id`             | Bearer JWT + `admin` role | Updates category metadata or active flag.                                       |
| `GET`   | `/api/v1/admin/courses`                    | Bearer JWT + `admin` role | Paginated, searchable course moderation queue across all statuses.              |
| `GET`   | `/api/v1/admin/courses/:courseId`          | Bearer JWT + `admin` role | Full syllabus & moderation detail inspection.                                   |
| `POST`  | `/api/v1/admin/courses/:courseId/moderate` | Bearer JWT + `admin` role | Applies `publish`, `reject`, `suspend`, or `restore` with mandatory audit logs. |
| `GET`   | `/api/v1/admin/course-reports`             | Bearer JWT + `admin` role | Lists learner-submitted course content reports.                                 |
| `PATCH` | `/api/v1/admin/course-reports/:reportId`   | Bearer JWT + `admin` role | Resolves or dismisses a course report with resolution notes.                    |

### `/api/v1/enrollments`, `/api/v1/learning`, & `/api/v1/certificates` (Implemented in M5)

| Method  | Path                                                                       | Auth / RBAC                       | Purpose                                                                                                 |
| ------- | -------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `POST`  | `/api/v1/courses/:courseId/enroll`                                         | Bearer JWT + `learner`            | Enrolls in a published free course (idempotent; paid courses return `402 ENROLLMENT_PAYMENT_REQUIRED`). |
| `GET`   | `/api/v1/enrollments/me`                                                   | Bearer JWT + `learner`            | Lists learner's active/completed enrollments with progress %, last lesson, and certificate info.        |
| `GET`   | `/api/v1/learning/courses/:courseId`                                       | Bearer JWT + `learner` (enrolled) | Returns authorized course player syllabus and lesson progress (`403 NOT_ENROLLED` otherwise).           |
| `GET`   | `/api/v1/learning/courses/:courseId/lessons/:lessonId/media`               | Enrolled or `isFreePreview`       | Streams protected lesson media/resources with `X-Content-Type-Options: nosniff`.                        |
| `PATCH` | `/api/v1/learning/courses/:courseId/lessons/:lessonId/progress`            | Bearer JWT + `learner` (enrolled) | Updates resume position, marks non-quiz lessons complete, recomputes %, auto-issues certificates.       |
| `GET`   | `/api/v1/learning/courses/:courseId/lessons/:lessonId/assessment`          | Bearer JWT + `learner` (enrolled) | Fetches quiz questions stripped of `correctOptionIndex` and `explanation`.                              |
| `POST`  | `/api/v1/learning/courses/:courseId/lessons/:lessonId/assessment/attempts` | Bearer JWT + `learner` (enrolled) | Grades quiz answers server-side, enforces `maxAttempts`, marks passed quiz complete, issues cert.       |
| `PUT`   | `/api/v1/teacher/courses/:courseId/lessons/:lessonId/assessment`           | Bearer JWT + `teacher` (owner)    | Creates or updates quiz questions, passing threshold, and max attempts for a quiz lesson.               |
| `GET`   | `/api/v1/teacher/courses/:courseId/engagement`                             | Bearer JWT + `teacher` (owner)    | Returns enrollment count, completion rate, lesson completions, and quiz pass rates.                     |
| `GET`   | `/api/v1/certificates/me`                                                  | Bearer JWT                        | Lists learner's earned completion certificates.                                                         |
| `GET`   | `/api/v1/certificates/verify/:certificateNumber`                           | Public                            | Verifies certificate code and snapshot metadata without leaking private user emails/IDs.                |

### `/api/v1/ai` & `/api/v1/teacher/ai` (Implemented in M6)

| Method | Path                               | Auth / RBAC                    | Purpose                                                                                              |
| ------ | ---------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/ai/quota`                 | Bearer JWT + `learner`         | Returns active plan tier (`free` \| `pro`), daily request/token counters, and monthly usage cap.     |
| `POST` | `/api/v1/ai/tutor/chat`            | Bearer JWT + `learner`         | Grounded AI tutor chat; course-scoped questions require enrollment (`403 NOT_ENROLLED` otherwise).   |
| `POST` | `/api/v1/ai/roadmaps`              | Bearer JWT + `learner`         | Generates a structured multi-step `LearningPlan` with weekly schedule blocks and persists it.        |
| `GET`  | `/api/v1/ai/roadmaps/me`           | Bearer JWT + `learner`         | Lists learner's persisted AI study roadmaps ordered newest-first.                                    |
| `POST` | `/api/v1/ai/topics/explain`        | Bearer JWT + `learner`         | Adaptive topic explanation (`beginner` \| `intermediate` \| `advanced`) with 30-min TTL caching.     |
| `POST` | `/api/v1/ai/assessments/assist`    | Bearer JWT + `learner`         | Quiz `hint` (never leaks answer key) or `explain_mistake` (requires submitted attempt first, `403`). |
| `GET`  | `/api/v1/ai/recommendations`       | Bearer JWT + `learner`         | Recommends un-enrolled published courses matched to learner plans and interests (15-min TTL cache).  |
| `GET`  | `/api/v1/ai/insights`              | Bearer JWT + `learner`         | Computes skill-gap readiness score and progress insights for a target role (10-min TTL cache).       |
| `POST` | `/api/v1/teacher/ai/generate-quiz` | Bearer JWT + `teacher` (owner) | Generates a reviewable quiz draft grounded in teacher-owned course curriculum (`403` IDOR guard).    |

Internal service contract between `apps/api` (`HttpAiServiceClient`) and `apps/ai-service` (`/internal/v1/*`): protected by `X-Internal-Service-Key` constant-time verification (`hmac.compare_digest`), returning `503 AI_SERVICE_UNAVAILABLE` if unreachable.

### `/api/v1/live-sessions`, `/api/v1/conversations`, `/api/v1/notifications`, & Community Moderation (Implemented in M7)

| Method   | Path                                                      | Auth / RBAC                     | Purpose                                                                                                     |
| -------- | --------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/v1/live-sessions`                                   | Public / Optional JWT           | Lists upcoming, live, and ended sessions (`joinUrl` stripped strictly from public listings).                |
| `POST`   | `/api/v1/live-sessions/:sessionId/register`               | Bearer JWT                      | Reserves a seat enforcing `maxSeats` (`409 SESSION_FULL`) and `enrolled_only` access (`403 NOT_ENROLLED`).  |
| `DELETE` | `/api/v1/live-sessions/:sessionId/register`               | Bearer JWT                      | Cancels learner registration and frees seat capacity.                                                       |
| `POST`   | `/api/v1/live-sessions/:sessionId/join`                   | Bearer JWT (Host / Registrant)  | Records `joinedAt` + `attended` attendance and returns HMAC-signed authorized `joinUrl`.                    |
| `GET`    | `/api/v1/teacher/live-sessions`                           | Bearer JWT + `teacher`          | Lists sessions hosted by the authenticated teacher.                                                         |
| `POST`   | `/api/v1/teacher/live-sessions`                           | Bearer JWT + `teacher`          | Schedules a live session via `LiveRoomProvider` and notifies enrolled learners if course-linked.            |
| `PATCH`  | `/api/v1/teacher/live-sessions/:sessionId`                | Bearer JWT + `teacher` (owner)  | Updates owned session schedule/capacity/details.                                                            |
| `POST`   | `/api/v1/teacher/live-sessions/:sessionId/status`         | Bearer JWT + `teacher` (owner)  | Transitions session status (`scheduled` \| `live` \| `ended` \| `cancelled`) and emits Socket.IO update.    |
| `GET`    | `/api/v1/teacher/live-sessions/:sessionId/attendance`     | Bearer JWT + `teacher` (owner)  | Returns registered/attended learner roster for owned session.                                               |
| `GET`    | `/api/v1/conversations`                                   | Bearer JWT                      | Lists authenticated user's 1:1 direct message conversations with unread counts.                             |
| `POST`   | `/api/v1/conversations`                                   | Bearer JWT                      | Opens or reuses a 1:1 conversation (e.g., learner ↔ course instructor).                                     |
| `GET`    | `/api/v1/conversations/:conversationId/messages`          | Bearer JWT (Participant)        | Returns messages scoped strictly to verified conversation participants (`403 FORBIDDEN` otherwise).         |
| `POST`   | `/api/v1/conversations/:conversationId/messages`          | Bearer JWT (Participant)        | Sends a direct message, emits `message:new` + `notification:new` via Socket.IO, increments unread count.    |
| `PATCH`  | `/api/v1/conversations/:conversationId/read`              | Bearer JWT (Participant)        | Marks conversation messages read for caller.                                                                |
| `GET`    | `/api/v1/courses/:courseId/discussions`                   | Bearer JWT (Enrolled / Teacher) | Lists course Q&A threads and pinned instructor announcements.                                               |
| `POST`   | `/api/v1/courses/:courseId/discussions`                   | Bearer JWT (Enrolled / Teacher) | Creates a Q&A discussion thread (`learner` or `instructor` badge).                                          |
| `POST`   | `/api/v1/courses/:courseId/discussions/:threadId/replies` | Bearer JWT (Enrolled / Teacher) | Posts reply, emits `discussion:reply` via Socket.IO, notifies thread author.                                |
| `POST`   | `/api/v1/teacher/courses/:courseId/announcements`         | Bearer JWT + `teacher` (owner)  | Posts pinned course announcement and dispatches `announcement` notifications to enrolled learners.          |
| `GET`    | `/api/v1/courses/:courseId/reviews`                       | Public                          | Lists visible verified learner reviews and current aggregate `ratingAverage` / `ratingCount`.               |
| `POST`   | `/api/v1/courses/:courseId/reviews`                       | Bearer JWT (Enrolled)           | Creates or updates caller's verified review (`403 NOT_ENROLLED` if un-enrolled), recalculates ratings.      |
| `GET`    | `/api/v1/notifications`                                   | Bearer JWT                      | Lists caller's notifications and unread count.                                                              |
| `PATCH`  | `/api/v1/notifications/read-all`                          | Bearer JWT                      | Marks all caller notifications as read.                                                                     |
| `PATCH`  | `/api/v1/notifications/:id/read`                          | Bearer JWT (Owner)              | Marks a single notification read.                                                                           |
| `POST`   | `/api/v1/community/reports`                               | Bearer JWT                      | Reports inappropriate message, discussion, or review (`targetType`, `targetId`, `reason`).                  |
| `GET`    | `/api/v1/admin/community-reports`                         | Bearer JWT + `admin` role       | Lists community moderation reports.                                                                         |
| `PATCH`  | `/api/v1/admin/community-reports/:reportId`               | Bearer JWT + `admin` role       | Applies `hide_target`, `resolve`, or `dismiss` (atomically updates ratings if hiding a review) + audit log. |

Socket.IO real-time server events (`apps/api/src/sockets/realtime.ts`): authenticates `socket.handshake.auth.token` JWT against active `Session` records, auto-joins `user:<userId>`, verifies participant/registrant/enrollment authorization before `conversation:join`, `live:join`, and `course:join`, and emits `message:new`, `notification:new`, `live:status_changed`, `discussion:new`, and `discussion:reply`.

### `/api/v1/billing`, `/api/v1/payments`, `/api/v1/subscriptions`, `/api/v1/webhooks`, & Earnings (Implemented in M8)

| Method  | Path                                       | Auth / RBAC                   | Purpose                                                                                              |
| ------- | ------------------------------------------ | ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| `GET`   | `/api/v1/billing/plans`                    | Public                        | Returns backend-configured Free, Pro Monthly (₹149), Pro Annual (₹1188 = ₹99/mo), and Institutional. |
| `POST`  | `/api/v1/billing/institutional-inquiries`  | Public                        | Captures institutional seat inquiries into `institutionalInquiries`.                                 |
| `POST`  | `/api/v1/payments/checkout`                | Bearer JWT                    | Computes authoritative server pricing & commission split (`20%` default) and creates gateway order.  |
| `POST`  | `/api/v1/payments/verify`                  | Bearer JWT (Owner)            | Verifies HMAC-SHA256 callback signature, marks paid, unlocks course `Enrollment` or `pro` tier.      |
| `GET`   | `/api/v1/payments/me`                      | Bearer JWT                    | Lists learner's transaction ledger.                                                                  |
| `GET`   | `/api/v1/payments/me/:paymentId/invoice`   | Bearer JWT (Owner/Admin)      | Returns structured invoice record for receipt display/printing.                                      |
| `GET`   | `/api/v1/subscriptions/me`                 | Bearer JWT                    | Returns active subscription metadata and current `tier`.                                             |
| `POST`  | `/api/v1/subscriptions/me/cancel`          | Bearer JWT                    | Toggles `cancelAtPeriodEnd` auto-renewal preference.                                                 |
| `POST`  | `/api/v1/webhooks/payments`                | HMAC Webhook Signature        | Verifies webhook HMAC-SHA256 signature and idempotently applies events via `processedEventIds`.      |
| `GET`   | `/api/v1/teacher/earnings`                 | Bearer JWT + `teacher`        | Aggregates gross sales, fees, net earnings, paid-out settlements, available balance, and courses.    |
| `PATCH` | `/api/v1/admin/billing/settings`           | Bearer JWT + `admin` role     | Updates Pro subscription pricing and platform commission % (audited in `auditLogs`).                 |
| `GET`   | `/api/v1/admin/payments`                   | Bearer JWT + `admin` role     | Lists platform transaction ledger.                                                                   |
| `POST`  | `/api/v1/admin/payments/:paymentId/refund` | Bearer JWT + `admin` role     | Issues refund, revokes course `Enrollment` / downgrades `pro` tier, and reverses teacher balance.    |
| `GET`   | `/api/v1/admin/payouts`                    | Bearer JWT + `finance:manage` | Lists teacher payout settlements.                                                                    |
| `POST`  | `/api/v1/admin/payouts`                    | Bearer JWT + `finance:manage` | Records paid teacher settlement while enforcing `amount <= availableBalance`.                        |

### Centralized Admin Governance (`/api/v1/admin/*`)

| Method      | Path                                               | Auth / Permission                     | Behavior                                                                              |
| ----------- | -------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------- |
| `GET`       | `/api/v1/platform/config`                          | Public                                | Returns public settings, published CMS content, and enabled feature flag settings.    |
| `POST`      | `/api/v1/contact`                                  | Public (Rate Limited)                 | Submits `/contact` inquiry into `contactSubmissions` and notifies admins.             |
| `GET`       | `/api/v1/admin/overview`                           | `analytics:read`                      | Returns platform KPIs, 7d/30d/90d time-series charts, activity, and security stats.   |
| `POST`      | `/api/v1/admin/courses`                            | `courses:manage`                      | Creates course directly via Admin Course Studio.                                      |
| `PATCH`     | `/api/v1/admin/courses/:courseId/discount`         | `courses:manage`                      | Sets catalog discount percentage (`0-90%`) on a paid course.                          |
| `POST`      | `/api/v1/admin/courses/:courseId/publish`          | `courses:manage`                      | Publishes course immediately without teacher moderation delay.                        |
| `POST`      | `/api/v1/admin/ai/generate-quiz`                   | `courses:manage`                      | Generates AI quiz draft for any Admin Studio course.                                  |
| `GET`       | `/api/v1/admin/users` & `GET /admin/users/:userId` | `students:manage`                     | Searches/filters users and retrieves enrollments, certificates & active sessions.     |
| `PATCH`     | `/api/v1/admin/users/:userId/role`                 | `security:manage`                     | Assigns role (`none` / `admin` / `super_admin`) and granular `adminPermissions[]`.    |
| `POST`      | `/api/v1/admin/admins`                             | `security:manage`                     | Creates a scoped Admin or Super Admin account with assigned permissions.              |
| `GET`       | `/api/v1/admin/teachers` & `PATCH .../commission`  | `teachers:manage`                     | Lists verified educators with earnings and sets custom platform fee % splits.         |
| `GET`       | `/api/v1/admin/feature-flags` & `PATCH .../:key`   | `features:manage`                     | Manages DB-backed feature toggles, rollout %, role gates, and schedule windows.       |
| `GET`       | `/api/v1/admin/ai/overview` & `PATCH .../ai-quota` | `ai:manage`                           | Monitors 30d/daily AI events & estimated USD costs; sets per-user daily AI limits.    |
| `GET/POST`  | `/api/v1/admin/coupons` & `/marketing/campaigns`   | `finance:manage` / `marketing:manage` | Manages discount coupons and tracked promotional campaigns / broadcasts.              |
| `GET/PUT`   | `/api/v1/admin/cms` & `POST /admin/cms/publish`    | `website:manage`                      | Manages CMS draft/published copy, SEO metadata, legal summaries & contact tickets.    |
| `GET/PATCH` | `/api/v1/admin/settings`                           | `settings:manage`                     | Updates branding, theme defaults, regional currency/timezone, AI limits, maintenance. |
| `GET`       | `/api/v1/admin/audit-logs`                         | `security:manage`                     | Queries immutable security and governance audit events.                               |
| `GET`       | `/api/v1/admin/system/health`                      | `system:manage`                       | Read-only DB ping/latency, collection stats, storage bytes, and AI/SMTP readiness.    |

## 5. Implementation Status Across Milestones

All backend API route modules (`/api/v1/*`) and centralized Admin Panel governance endpoints are implemented cleanly with Zod validation, Mongoose persistence, granular RBAC (`requirePermission`), and automated Vitest verification.
