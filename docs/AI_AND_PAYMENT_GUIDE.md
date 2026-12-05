# SkillSphere — AI Engine & Payment System Deep Dive

> This guide gives you complete clarity on **what actually happens behind the scenes** for every AI feature and every rupee/dollar transaction—clearly separating **real external integrations**, **deterministic rule-based engines**, and **sandbox simulations**.

---

## Part 1: How the AI System Actually Works

### Architecture: 3 Hops from Student to Answer

1. **Browser (`apps/web`)**: Student submits a prompt on `/ai-hub` or inside `CoursePlayerPage` (or Teacher clicks `Generate Quiz with AI` inside `CourseEditorPage`).
2. **Main Backend API (`apps/api/src/modules/ai/`)**:
   - Verifies login & `learner` (or `teacher`) permission.
   - Checks Express rate limit (**20 requests per 60 seconds**, skipped in automated tests).
   - Checks MongoDB `aiInteractions` for **daily & monthly user quotas** (UTC calendar boundaries).
   - Checks an **in-memory JavaScript `Map` cache** (note: Redis is _not_ wired yet even though `REDIS_URL` appears in `.env.example`).
   - Sends an internal authenticated HTTP request (`X-Internal-Service-Key`, **15-second timeout**) to the Python FastAPI AI microservice (`AI_SERVICE_URL=http://localhost:8000`).
   - **Important:** If FastAPI is offline or times out, `apps/api` logs `status: "provider_error"` and returns **`503 AI_SERVICE_UNAVAILABLE`** (there is no Node fallback).
3. **Python FastAPI AI Service (`apps/ai-service/`)**:
   - Inspects `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, and `AI_PROVIDER_BASE_URL` in `app/core/config.py`.
   - Routes to `OpenAICompatibleProvider` **only if** `AI_PROVIDER` is `"openai"` or `"openai_compatible"` and `AI_API_KEY` is real (not empty or `"replace_with_*"`).
   - Otherwise uses `FallbackDeterministicProvider` (`model: "skillsphere-rule-engine-v1"`).

### Critical Reality Check: Real LLM vs. Deterministic Rule Logic

| AI Feature                                | Frontend Location                                                   | API Endpoint                            | Real LLM Call (When OpenAI Configured)?         | Current Implementation Reality                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI Personal Tutor**                     | `/ai-hub` (`AI Tutor` tab) & `CoursePlayerPage` (`Ask SkillSphere`) | `POST /api/v1/ai/tutor/chat`            | **Yes** (`OpenAICompatibleProvider.tutor_chat`) | Calls `{AI_PROVIDER_BASE_URL}/chat/completions` (default `https://api.openai.com/v1`) at `temperature: 0.3`. Falls back automatically to `FallbackDeterministicProvider` on error. _(Quirk: Conversation `history` is accepted by the API but **not forwarded** into the OpenAI messages array yet—each prompt only sees system prompt + course context + current query.)_ |
| **Topic Explainer**                       | `/ai-hub` (`Topic Explainer` tab)                                   | `POST /api/v1/ai/topics/explain`        | **No**                                          | Inherits `FallbackDeterministicProvider.explain_topic` — **always rule-based Python templates** even with OpenAI configured. Cached 30 min.                                                                                                                                                                                                                                |
| **Personalized Learning Roadmap**         | `/ai-hub` (`Learning Roadmap` tab)                                  | `POST /api/v1/ai/roadmaps`              | **No**                                          | Inherits `FallbackDeterministicProvider.generate_roadmap` — **always rule-based Python templates**. Saved in MongoDB `learningPlans`. _(Quirk: HTTP payload sends `course_id` while FastAPI checks `c.get("id", "")`, leaving `recommended_course_ids` empty.)_                                                                                                            |
| **Course Recommendations**                | `/ai-hub` (`Recommendations` tab)                                   | `GET /api/v1/ai/recommendations`        | **No**                                          | Inherits `FallbackDeterministicProvider.recommend_courses` — **always rule-based matching**. Cached 15 min. _(Quirk: Same `course_id` vs `id` mismatch in FastAPI skips catalog courses over HTTP.)_                                                                                                                                                                       |
| **Skill Gap & Progress Insights**         | `/ai-hub` (`Skill Gap & Insights` tab)                              | `GET /api/v1/ai/insights`               | **No**                                          | Calls 2 Python endpoints in parallel (`analyze_skill_gap` & `progress_insights`) — **both always rule-based**. Cached 10 min. _(Quirk: When uncached, logs 2 interactions, consuming 2 quota requests.)_                                                                                                                                                                   |
| **Quiz Hint & Explain Mistake**           | `CoursePlayerPage` (inside Quiz)                                    | `POST /api/v1/ai/assessments/assist`    | **No**                                          | Inherits `FallbackDeterministicProvider.assessment_assist` — **always rule-based**. Strictly blocks answer leaking on `"hint"`. _(Quirk: Frontend sends `attemptId: null`.)_                                                                                                                                                                                               |
| **Teacher Quiz Generator**                | `CourseEditorPage` (`Generate Quiz with AI`)                        | `POST /api/v1/teacher/ai/generate-quiz` | **No**                                          | Inherits `FallbackDeterministicProvider.generate_quiz` — **always rule-based draft questions**.                                                                                                                                                                                                                                                                            |
| **Gemini Support (`AI_PROVIDER=gemini`)** | Env configuration                                                   | All AI routes                           | **Not Implemented**                             | No Gemini client/SDK exists (`google-generativeai` is not installed). Setting `AI_PROVIDER=gemini` falls back silently to `FallbackDeterministicProvider`.                                                                                                                                                                                                                 |

### How Syllabus Grounding (`course_retriever.py`) Works

- FastAPI's `CourseContextRetriever` is **not a vector database or embedding search**—it splits course info into text chunks, strips words into lowercase alphanumeric sets (`>= 2` chars), ranks chunks by overlapping keyword counts, and returns up to `3` citation snippets (`<= 220` chars).
- **Important HTTP Mismatch Found in Code:** `apps/api/src/modules/ai/ai.service.ts` builds `{ course_id, title, subtitle, description, level, chunks: [...] }`, while FastAPI `CourseContextInput` (`schemas/ai.py`) expects `sections` and `learning_outcomes` and ignores `chunks`. As a result, over HTTP, `CourseContextRetriever` currently only sees the course's overview (`title`, `subtitle`, `description`), not individual lesson chunks.

### AI Quotas, Caching & Cost Tracking (`ai.service.ts` & `aiInteractions`)

- **Free Starter Quota:** `10` requests/day, `15,000` tokens/day, `120` requests/month (`maxInputChars: 1,200`, `maxOutputTokens: 600`).
- **Learner Pro Quota:** `60` requests/day, `120,000` tokens/day, `1,200` requests/month (`maxInputChars: 2,000`, `maxOutputTokens: 1,000`).
- **Cache Behavior:** Repeated Topic Explainer (`30m`), Recommendations (`15m`), and Insights (`10m`) calls return from the in-memory `Map` with `cached: true`, **`0` quota used**, and `$0` estimated cost. Cache clears whenever the Node API restarts.
- **Cost Implications:** Every real OpenAI call logs `tokensInput`, `tokensOutput`, `provider`, `model`, and `estimatedCostUsd` in MongoDB `aiInteractions`—and strict `429 AI_QUOTA_EXCEEDED` limits protect you from runaway API bills. _(Note: No Admin UI displays `aiInteractions` spend yet.)_

---

## Part 2: How the Complete Payment System Works

### Plans & Revenue Model (Configured in `billingSettings`)

1. **Starter (`free` tier):** `₹0`. Unlimited access to free published courses + `10` daily AI requests (`120`/month).
2. **Learner Pro (`pro` tier):** Server defaults: **`₹149`/month** or **`₹1,188`/year** (`₹99`/mo effective) in INR, and **`$5`/month** or **`$48`/year** in USD. Unlocks `60` daily / `1,200` monthly AI requests.
3. **Educator Studio:** **`₹0` monthly fee**. Teachers keep **`80%`** of net paid course revenue and SkillSphere retains a **`20%`** platform commission (Admin-configurable anywhere between **`5%` and `50%`** via `/admin/billing`).
4. **Institutions & Teams:** Custom quote via modal on `/pricing` (`POST /billing/institutional-inquiries` → stored in MongoDB `institutionalInquiries`).

### Zero-Trust Checkout & Commission Math (`BillingService`)

- **Frontend never sets the price:** When a user clicks **Buy Course & Enroll** or **Upgrade to Pro**, the frontend only sends `{ itemType, courseId/planCode, currency }`.
- The backend queries MongoDB (`courses` or `billingSettings`), calculates exact totals on the server, generates an invoice number (`INV-YYYY-<8HEX>`), and computes revenue splits:
  - **Paid Course Purchase:** `platformFeeAmount = grossAmount × (platformCommissionPercent / 100)`, `teacherNetAmount = grossAmount - platformFeeAmount`.
  - **Pro Subscription:** `platformFeeAmount = grossAmount`, `teacherNetAmount = 0`.
- Access (`enrollments` or `subscriptions` + `user.subscriptionTier = "pro"`) is **never granted** until payment verification or a valid cryptographic webhook confirms `paid`/`captured` status.

### Gateway Reality Check: Sandbox vs. Razorpay vs. Stripe (`paymentGatewayProvider.ts`)

No `razorpay` or `stripe` npm SDK packages are installed; `apps/api` uses raw Node `fetch` + `crypto`:

| Gateway Mode                                       | What Works Right Now                                                                                                                                                                                                                                                                                                                                                                           | What Is Missing / Incomplete                                                                                                                                         |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`PAYMENT_PROVIDER=sandbox`** _(Current Default)_ | **100% Complete for Testing.** Creates deterministic `order_sbx_*` & `pay_sbx_*` IDs, signs with HMAC-SHA256 (`PAYMENT_KEY_SECRET`), displays `Approve Sandbox Payment` / `Simulate Failed Payment` buttons in `CheckoutModal`, verifies signature cleanly, processes webhooks with `PAYMENT_WEBHOOK_SECRET`, grants enrollments/Pro plans, creates JSON invoices, and supports local refunds. | No real money moves (by design for safe testing).                                                                                                                    |
| **`PAYMENT_PROVIDER=razorpay`** _(Partial)_        | Real HTTP `POST https://api.razorpay.com/v1/orders` (in paise/cents) + HMAC-SHA256 verification (`providerOrderId                                                                                                                                                                                                                                                                              | providerPaymentId`) match Razorpay Standard Checkout signatures!                                                                                                     | Frontend `CheckoutModal` only renders Sandbox approve/fail buttons (no Razorpay Checkout popup script); `handlePaymentWebhook` expects SkillSphere's custom `{ eventId, eventType, providerOrderId }` JSON rather than raw Razorpay webhook events (`payment.captured` entity structure); refunds do **not** call Razorpay Refund API. |
| **`PAYMENT_PROVIDER=stripe`** _(Incomplete)_       | Calls `POST https://api.stripe.com/v1/payment_intents` to create a PaymentIntent ID.                                                                                                                                                                                                                                                                                                           | Does **not** return `client_secret` to frontend; no publishable key env var or Stripe Elements UI in `CheckoutModal`; `verifyCallbackSignature` uses Razorpay `order | payment`HMAC instead of Stripe PaymentIntent retrieval; webhook handler does not read`stripe-signature` (`t=...,v1=...`) or translate Stripe webhook JSON; refunds do **not** call Stripe Refund API.                                                                                                                                  |

### Billing History, Invoices, Subscriptions, Refunds & Teacher Payouts

- **Subscriptions (`/billing`):** Users can view renewal dates and click **Cancel at Period End** (`POST /subscriptions/me/cancel`) to prevent renewal (or resume it). No mid-cycle self-serve cancellation or plan switcher exists on `/billing`.
- **Invoices (`/billing`):** `GET /payments/me/:id/invoice` returns structured invoice data shown in a modal (`Print Receipt` uses browser `window.print()`, no PDF download).
- **Refunds (`/admin/billing`):** Clicking **Issue Refund** marks `payments.status = "refunded"` in MongoDB, sets course enrollment to `"revoked"` (or cancels Pro subscription back to `"free"`), and logs an `auditLogs` entry.
  - **Important Gaps:** (1) Does **not** call Razorpay/Stripe refund endpoints externally; (2) Does **not** set `certificates.isValid = false` (issued certificates remain verified unless updated in DB).
- **Teacher Earnings & Payouts:**
  - `GET /teacher/earnings` sums `paid` course payments (`teacherNetAmount`), subtracts recorded payouts (`payouts`), and shows `availableBalance`.
  - **No automated bank/UPI transfer or teacher withdrawal button exists:** Teachers cannot click "Withdraw"; Admins send funds externally (NEFT/UPI/bank transfer) and enter the UTR/TX ID on `/admin/billing` (`Record Paid Settlement`), which validates `amount <= availableBalance` and writes a `"paid"` record to `payouts`.
