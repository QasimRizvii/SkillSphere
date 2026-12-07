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

### `learningPlans` (`apps/api/src/database/models/learningPlan.model.ts`, M6)

- **Fields:** `userId` (`ref: "User"`), `goal`, `targetRole`, `currentLevel` (`beginner | intermediate | advanced`), `weeklyHours`, `summary`, embedded `milestones` (`stepNumber`, `title`, `description`, `estimatedHours`, `recommendedCourseIds`, `completed`), embedded `studySchedule` (`dayLabel`, `focusTopic`, `durationMinutes`), timestamps.
- **Indexes:**
  - `{ userId: 1, createdAt: -1 }`

### `aiInteractions` (`apps/api/src/database/models/aiInteraction.model.ts`, M6)

- **Fields:** `userId` (`ref: "User"`), `courseId` (`ref: "Course"`, nullable), `featureType` (`tutor | roadmap | quiz_generate | assessment_assist | recommendations | skill_gap | progress_insights | topic_explain | study_plan`), `provider`, `model`, `tokensInput`, `tokensOutput`, `estimatedCostUsd`, `cached`, `status` (`success | quota_exceeded | provider_error`), timestamps.
- **Indexes:**
  - `{ userId: 1, createdAt: -1 }`

Note: `users` also stores `subscriptionTier: "free" | "pro"` (default `"free"`) for server-side AI quota policy enforcement.

### `liveSessions` (`apps/api/src/database/models/liveSession.model.ts`, M7)

- **Fields:** `teacherId` (`ref: "User"`), `courseId` (nullable `ref: "Course"`), `title`, `description`, `scheduledStartAt`, `durationMinutes`, `maxSeats`, `registeredCount`, `accessMode` (`enrolled_only | public_free`), `status` (`scheduled | live | ended | cancelled`), `providerName`, `externalRoomId`, `joinUrl` (`select: false`), `recordingUrl`, embedded `attendees` (`userId`, `registeredAt`, `joinedAt`, `leftAt`, `status`), timestamps.
- **Indexes:** `{ status: 1, scheduledStartAt: 1 }`, `{ teacherId: 1, scheduledStartAt: -1 }`, `{ courseId: 1, scheduledStartAt: 1 }`.

### `conversations` & `messages` (`apps/api/src/database/models/conversation.model.ts`, `message.model.ts`, M7)

- **Fields (`conversations`):** `participantIds`, `participantKey` (`unique: true`), `courseId`, `lastMessageAt`, `lastMessagePreview`, `unreadCounts` (Map), timestamps.
- **Fields (`messages`):** `conversationId` (`ref: "Conversation"`), `senderId` (`ref: "User"`), `body`, `readBy`, `isDeleted`, timestamps.
- **Indexes:** `{ conversationId: 1, createdAt: -1 }`.

### `courseDiscussions` & `reviews` (`apps/api/src/database/models/courseDiscussion.model.ts`, `review.model.ts`, M7)

- **Fields (`courseDiscussions`):** `courseId`, `lessonId`, `authorId`, `authorRoleBadge`, `title`, `body`, `isPinned`, `isLocked`, `isHidden`, embedded `replies`, timestamps. Index: `{ courseId: 1, isPinned: -1, updatedAt: -1 }`.
- **Fields (`reviews`):** `courseId`, `userId`, `rating` (`1..5`), `title`, `comment`, `isHidden`, timestamps. Unique compound index: `{ courseId: 1, userId: 1 }`.

### `notifications` & `communityReports` (`apps/api/src/database/models/notification.model.ts`, `communityReport.model.ts`, M7)

- **Fields (`notifications`):** `userId`, `type`, `title`, `body`, `link`, `isRead`, timestamps. Index: `{ userId: 1, isRead: 1, createdAt: -1 }`.
- **Fields (`communityReports`):** `reporterId`, `targetType` (`message | discussion | review`), `targetId`, `reason`, `details`, `status` (`open | resolved | dismissed`), `resolvedBy`, `resolutionNotes`, timestamps. Index: `{ status: 1, createdAt: -1 }`.

### `billingSettings`, `payments`, `subscriptions`, `payouts`, & `institutionalInquiries` (Implemented in M8)

- **`billingSettings` (`apps/api/src/database/models/billingSettings.model.ts`):** Singleton configuration (`proMonthlyInr`: `149`, `proAnnualInr`: `1188`, `proMonthlyUsd`: `5`, `proAnnualUsd`: `48`, `platformCommissionPercent`: `20`, `updatedBy`).
- **`payments` (`apps/api/src/database/models/payment.model.ts`):** `invoiceNumber` (`unique: true`), `userId`, `itemType`, `courseId`, `planCode`, `teacherId`, `grossAmount`, `platformFeeAmount`, `teacherNetAmount`, `currency`, `provider`, `providerOrderId` (`unique, sparse`), `providerPaymentId` (`unique, sparse`), `status`, `failureReason`, `refundedAt`, `refundReason`, `processedEventIds`. Indexes: `{ userId: 1, createdAt: -1 }`, `{ teacherId: 1, status: 1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }`.
- **`subscriptions` (`apps/api/src/database/models/subscription.model.ts`):** `userId` (`unique: true`), `planCode`, `status`, `currency`, `amountPaid`, `currentPeriodStart`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `latestPaymentId`.
- **`payouts` (`apps/api/src/database/models/payout.model.ts`):** `teacherId`, `amount`, `currency`, `status`, `payoutMethodSummary`, `payoutReference`, `processedBy`, `notes`, `paidAt`. Index: `{ teacherId: 1, createdAt: -1 }`.
- **`institutionalInquiries` (`apps/api/src/database/models/institutionalInquiry.model.ts`):** `organizationName`, `contactName`, `contactEmail`, `seatCount`, `notes`, `status`.

## 4. Centralized Admin, CMS, Feature Flags & Growth Collections

- **`platformSettings` (`apps/api/src/database/models/platformSettings.model.ts`):** Singleton (`key: "default"`) storing non-secret branding (`siteName`, `tagline`, `logoUrl`, `faviconUrl`, `defaultTheme`, `accentColor`, `defaultCurrency`, `defaultTimezone`, `supportedLanguages`), operational gates (`maintenanceMode`, `maintenanceMessage`, `allowRegistration`, `allowTeacherApplications`), and global AI limits (`freeDailyAiLimit`, `proDailyAiLimit`).
- **`platformContent` (`apps/api/src/database/models/platformContent.model.ts`):** Singleton (`key: "default"`) storing `draft` and `published` CMS structures (hero content, notice banner, pricing note, footer tagline, About/Contact copy, navbar/footer links, FAQs, **SEO metadata**, and **static policy summaries**) plus `publishedAt`.
- **`featureFlags` (`apps/api/src/database/models/featureFlag.model.ts`):** Database-backed toggles (`key` unique) storing `enabled`, `rolloutPercent`, `allowedRoles`, optional schedule windows, and settings metadata for safe module gating.
- **`coupons` (`apps/api/src/database/models/coupon.model.ts`):** Promotional discount coupons (`code` unique uppercase, `discountType`, `discountValue`, `currency`, `applicableTo`, `minOrderAmount`, `maxUses`, `usedCount`, `isActive`, `expiresAt`).
- **`marketingCampaigns` (`apps/api/src/database/models/marketingCampaign.model.ts`):** Tracked promotional campaigns (`channel`, `status`, copy, optional `couponCode`, audience, impressions/clicks/conversions).
- **`contactSubmissions` (`apps/api/src/database/models/contactSubmission.model.ts`):** Persists public `/contact` support submissions (`fullName`, `email`, `category`, `subject`, `message`, `status`, `resolutionNotes`, `resolvedBy`).

## 5. Migrations, Backups & Rollback Procedures

- **Non-Destructive Migration:** `pnpm --filter @skillsphere/api db:migrate` runs [`migrate.ts`](../apps/api/src/scripts/migrate.ts), migrating any legacy `adminRole: "owner"` rows to `"super_admin"` with full `ALL_ADMIN_PERMISSIONS`, backfilling `mfaEnabled`, `certificateSettings`, and `isMandatory` defaults, seeding default `featureFlags`, initializing singleton settings/CMS records, and syncing Mongoose indexes without dropping existing data.
- **Primary Admin Bootstrap CLI:** Set `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`, and `ADMIN_BOOTSTRAP_NAME` in the environment and run `pnpm --filter @skillsphere/api bootstrap:admin` to securely create or promote the primary `super_admin` account (legacy `OWNER_BOOTSTRAP_*` env vars remain accepted as fallbacks during migration).
- **Backup Before Release:** Run `MONGODB_URI=... node infrastructure/scripts/backup-db.mjs` to dump every collection into timestamped JSON snapshots plus `manifest.json` under `infrastructure/backups/`.
- **Rollback / Restore:** Run `MONGODB_URI=... node infrastructure/scripts/restore-db.mjs <backupDir>` (upsert missing documents non-destructively) or add `--replace` to restore a collection snapshot cleanly during incident recovery.

## 6. Indexing & Consistency Strategy

- **Unique Indexes:** `users.email`, `sessions.refreshTokenHash`, `authTokens.tokenHash`, `courses.slug`, `certificates.certificateNumber`, `payments.invoiceNumber`, `payments.providerOrderId`, `payments.providerPaymentId`, `subscriptions.userId`, compound unique `(courseId, userId)` on `reviews`, and compound unique `(userId, courseId)` on `enrollments`.
- **TTL Indexes:** `sessions.expiresAt` and `authTokens.expiresAt` automatically expire stale session and verification/reset documents.
- **Consistency & Idempotency:** Payment verification and webhook handlers track `processedEventIds` and verify payment state transitions before mutating `enrollments`, `users.subscriptionTier`, and teacher earnings balances.
