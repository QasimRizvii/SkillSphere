# Database Architecture — SkillSphere AI

## 1. Database Choice & Naming

- **Engine:** MongoDB Atlas (with Mongoose ODM in `apps/api`)
- **Database Name:** `skillsphere_ai`
- **Rationale:** SkillSphere AI combines structured transactional entities (users, sessions, enrollments, payments) with rich hierarchical documents (course curricula, personalized AI learning plans, assessment structures, AI interaction metadata, and audit payloads).

## 2. Connection Management (Implemented in M0)

Implemented in `apps/api/src/database/mongo.ts`:

- Environment-driven `MONGODB_URI` and `MONGODB_DB_NAME` (`skillsphere_ai`)
- Lifecycle event listeners (`connected`, `disconnected`, `error`) logged via Pino without exposing credentials
- Graceful disconnect on `SIGINT` and `SIGTERM`
- Live admin `ping()` inspection powering `GET /api/v1/health/database`

## 3. Implemented Schemas (M2)

### `users` (`apps/api/src/database/models/user.model.ts`)

- **Fields:** `fullName`, `email` (lowercase), `passwordHash` (`select: false`), `capabilities` (`{ learner: boolean, teacher: boolean }`), `teacherStatus` (`none | pending | approved | rejected`), `adminRole` (`none | admin | super_admin`), `isEmailVerified`, `emailVerifiedAt`, `status` (`active | suspended | disabled`), `failedLoginAttempts` (`select: false`), `lockedUntil` (`select: false`), `headline`, `bio`, `timezone`, `preferredLanguage`, `avatarUrl`, `lastLoginAt`, timestamps.
- **Serialization:** `toJSON` explicitly strips `passwordHash`, `failedLoginAttempts`, `lockedUntil`, and `__v`.
- **Indexes:**
  - `{ email: 1 }` (`unique: true`)
  - `{ status: 1, adminRole: 1 }`
  - `{ teacherStatus: 1 }`

### `sessions` (`apps/api/src/database/models/session.model.ts`)

- **Fields:** `userId` (`ObjectId` ref `User`), `familyId`, `refreshTokenHash` (`select: false`), `userAgent`, `ipAddress`, `lastUsedAt`, `expiresAt`, `revokedAt`, `revokedReason`, timestamps.
- **Indexes:**
  - `{ refreshTokenHash: 1 }` (`unique: true`)
  - `{ userId: 1, revokedAt: 1 }`
  - `{ familyId: 1 }`
  - `{ expiresAt: 1 }` (`expireAfterSeconds: 0` TTL index)

### `authTokens` (`apps/api/src/database/models/authToken.model.ts`)

- **Fields:** `userId` (`ObjectId` ref `User`), `type` (`email_verification | password_reset`), `tokenHash` (HMAC-SHA256), `expiresAt`, `usedAt`, timestamps.
- **Indexes:**
  - `{ tokenHash: 1 }` (`unique: true`)
  - `{ userId: 1, type: 1 }`
  - `{ expiresAt: 1 }` (`expireAfterSeconds: 0` TTL index)

### `teacherApplications` (`apps/api/src/database/models/teacherApplication.model.ts`, M3)

- **Fields:** `userId` (`ObjectId` ref `User`), `status` (`draft | submitted | under_review | changes_requested | approved | rejected`), `headline`, `bio`, `expertiseAreas`, `languages`, `yearsOfExperience`, `qualifications`, `experience`, `portfolioUrl`, `linkedinUrl`, `documents` (`documentId`, `originalName`, `mimeType`, `sizeBytes`, `storageKey`, `documentType`, `uploadedAt`), `submittedAt`, `reviewedAt`, `reviewedBy`, `reviewNotes`, `rejectionReason`, `decisionHistory`, timestamps.
- **Indexes:**
  - `{ userId: 1 }` (`unique: true`)
  - `{ status: 1, submittedAt: -1 }`

### `teacherProfiles` (`apps/api/src/database/models/teacherProfile.model.ts`, M3)

- **Fields:** `userId` (`ObjectId` ref `User`), `displayName`, `headline`, `bio`, `expertiseAreas`, `languages`, `qualificationsSummary`, `isVerifiedEducator`, `approvedAt`, timestamps.
- **Indexes:**
  - `{ userId: 1 }` (`unique: true`)
  - `{ isVerifiedEducator: 1 }`

### `auditLogs` (`apps/api/src/database/models/auditLog.model.ts`, M3)

- **Fields:** `actorId` (`ObjectId` ref `User`), `action`, `targetType`, `targetId`, `metadata`, `createdAt`.
- **Indexes:**
  - `{ actorId: 1 }`
  - `{ targetType: 1, targetId: 1, createdAt: -1 }`

### `categories` (`apps/api/src/database/models/category.model.ts`, M4)

- **Fields:** `name`, `slug`, `description`, `icon`, `isActive`, `displayOrder`, timestamps.
- **Indexes:**
  - `{ name: 1 }` (`unique: true`)
  - `{ slug: 1 }` (`unique: true`)
  - `{ isActive: 1, displayOrder: 1 }`

### `courses` (`apps/api/src/database/models/course.model.ts`, M4)

- **Fields:** `teacherId` (`ObjectId` ref `User`), `teacherProfileId` (`ObjectId` ref `TeacherProfile`), `title`, `slug`, `subtitle`, `description`, `categoryId` (`ObjectId` ref `Category`), `level`, `language`, `thumbnailStorageKey`, `promoVideoMeta`, `pricing` (`isFree`, `amount`, `currency`), `learningOutcomes`, `prerequisites`, `tags`, embedded ordered `sections` & `lessons` (`lessonId`, `title`, `description`, `type`, `durationMinutes`, `isFreePreview`, `mediaAssetKey`, `order`), `totalDurationMinutes`, `totalLessons`, `status`, `moderationNotes`, `moderatedBy`, `moderatedAt`, `ratingAverage`, `ratingCount`, `enrollmentCount`, `publishedAt`, timestamps.
- **Indexes:**
  - `{ slug: 1 }` (`unique: true`)
  - `{ status: 1, categoryId: 1, publishedAt: -1 }`
  - `{ teacherId: 1, status: 1 }`
  - `{ title: "text", subtitle: "text", tags: "text" }`

### `courseReports` (`apps/api/src/database/models/courseReport.model.ts`, M4)

- **Fields:** `courseId` (`ObjectId` ref `Course`), `reporterId` (`ObjectId` ref `User`), `reason`, `details`, `status`, `resolvedBy`, `resolutionNotes`, timestamps.
- **Indexes:**
  - `{ status: 1, createdAt: -1 }`
  - `{ courseId: 1, reporterId: 1 }`

### `enrollments` (`apps/api/src/database/models/enrollment.model.ts`, M5)

- **Fields:** `userId` (`ObjectId` ref `User`), `courseId` (`ObjectId` ref `Course`), `status` (`active | completed | revoked`), `enrolledAt`, `lastAccessedAt`, `lastLessonId`, `progressPercent`, `completedLessonsCount`, `totalLessonsSnapshot`, `completedAt`, `certificateId`, timestamps.
- **Indexes:**
  - `{ userId: 1, courseId: 1 }` (`unique: true`)
  - `{ userId: 1, status: 1, lastAccessedAt: -1 }`
  - `{ courseId: 1, status: 1 }`

### `learningProgress` (`apps/api/src/database/models/learningProgress.model.ts`, M5)

- **Fields:** `userId`, `courseId`, `enrollmentId`, `lessonId`, `isCompleted`, `lastPositionSeconds`, `totalWatchedSeconds`, `completedAt`, timestamps.
- **Indexes:**
  - `{ userId: 1, courseId: 1, lessonId: 1 }` (`unique: true`)

### `assessments` & `assessmentAttempts` (`apps/api/src/database/models/assessment.model.ts`, `assessmentAttempt.model.ts`, M5)

- **Fields (`assessments`):** `courseId`, `sectionId`, `lessonId` (`unique: true`), `title`, `description`, `passingScorePercent`, `maxAttempts`, embedded `questions` (`questionId`, `prompt`, `options`, `correctOptionIndex`, `explanation`), timestamps.
- **Fields (`assessmentAttempts`):** `userId`, `courseId`, `assessmentId`, `attemptNumber`, `answers`, `scorePercent`, `passed`, `submittedAt`, timestamps.
- **Indexes:** `{ courseId: 1, lessonId: 1 }` (`unique: true`), `{ userId: 1, assessmentId: 1, attemptNumber: 1 }` (`unique: true`).

### `certificates` (`apps/api/src/database/models/certificate.model.ts`, M5)

- **Fields:** `certificateNumber` (`unique: true`), `userId`, `courseId`, `enrollmentId` (`unique: true`), `learnerNameSnapshot`, `courseTitleSnapshot`, `instructorNameSnapshot`, `issuedAt`, `isValid`, timestamps.
- **Indexes:** `{ certificateNumber: 1 }` (`unique: true`), `{ enrollmentId: 1 }` (`unique: true`), `{ userId: 1, issuedAt: -1 }`.

## 4. Planned Collection Architecture (M6+)

| Collection           | Purpose                                                                      | Main Relationships                                                            |
| -------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `bookings`           | Scheduled 1:1 or group live class reservations and session links             | Links `users` (`learnerId`, `teacherId`), optional `courseId` and `paymentId` |
| `payments`           | Payment gateway transactions, currency, gross/net amounts, idempotency keys  | Links `users` (`payerId`), `enrollments`/`bookings`                           |
| `payouts`            | Teacher earnings settlements, platform fees, payout status                   | Many-to-one with `users` (`teacherId`), aggregates `payments`                 |
| `reviews`            | Learner ratings and feedback on courses and teachers                         | Links `users` (`reviewerId`), `courses` (`courseId`) or `teacherProfiles`     |
| `learningPlans`      | Personalized AI-generated study roadmaps and milestones                      | Many-to-one with `users` (`learnerId`), references `courses`/`categories`     |
| `learningProgress`   | Per-learner lesson completion, time spent, streak metrics                    | Links `users` (`learnerId`), `courses` (`courseId`), `lessons` (`lessonId`)   |
| `assessments`        | Quizzes and skill evaluations (instructor-authored or AI-generated)          | Optional `courseId` / `lessonId` / `creatorId`                                |
| `assessmentAttempts` | Learner submissions, scores, answers, grading metadata                       | Links `assessments` (`assessmentId`) and `users` (`learnerId`)                |
| `conversations`      | Direct/group messaging threads and AI tutor chat sessions                    | References participant `users` (`participantIds`)                             |
| `messages`           | Individual chat messages within conversations                                | Many-to-one with `conversations` (`conversationId`) and `users` (`senderId`)  |
| `certificates`       | Verifiable course completion certificates with unique verification codes     | Links `users` (`learnerId`), `courses` (`courseId`), `enrollments`            |
| `notifications`      | In-app and multi-channel notification delivery records                       | Many-to-one with `users` (`recipientId`)                                      |
| `aiInteractions`     | Prompt/response audit, token usage, latency, safety flags for AI requests    | Links `users` (`userId`), optional `learningPlanId` / `conversationId`        |
| `auditLogs`          | Immutable security and admin action trail (approvals, role changes, payouts) | Links actor `users` (`actorId`) and target entity metadata                    |

## 5. Indexing & Consistency Strategy

- **Unique Indexes:** `users.email`, `sessions.refreshTokenHash`, `authTokens.tokenHash`, plus planned `courses.slug`, `certificates.verificationCode`, `payments.idempotencyKey`, and compound unique `(learnerId, courseId)` on `enrollments`.
- **TTL Indexes:** `sessions.expiresAt` and `authTokens.expiresAt` automatically expire stale session and verification/reset documents.
- **Consistency:** Critical multi-document state transitions in M3+ (e.g., payment confirmation + enrollment creation) will use MongoDB replica-set transactions alongside idempotency keys.
