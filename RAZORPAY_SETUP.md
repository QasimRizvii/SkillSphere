# Razorpay Payment Gateway Setup Guide — SkillSphere AI

SkillSphere AI integrates **Razorpay Standard Checkout** permanently on the backend and frontend. Switching between **Sandbox** (`RAZORPAY_ENABLED=false`), **Razorpay Test Mode** (`RAZORPAY_MODE=test`), and **Razorpay Live Mode** (`RAZORPAY_MODE=live`) requires **only `.env` updates and a backend/frontend restart** — no source code changes are required.

---

## 1. Create a Razorpay Account

1. Sign up at [https://dashboard.razorpay.com](https://dashboard.razorpay.com).
2. Complete your basic business/organisation profile in the onboarding checklist.
3. For **Test Mode**, you can generate Test API keys immediately before full KYC verification completes.
4. For **Live Mode**, complete KYC verification and register & verify your production domain in the Razorpay Dashboard before enabling live payments.

---

## 2. Generate Test API Keys

1. Sign in to the [Razorpay Dashboard](https://dashboard.razorpay.com).
2. Use the top toggle to switch to **Test Mode**.
3. Go to **Account & Settings → API Keys** (under Website and App Settings).
4. Click **Generate Test Key**.
5. Copy:
   - **Key ID** (starts with `rzp_test_`)
   - **Key Secret** (download or store securely — shown once)

---

## 3. Generate Live API Keys

1. After Razorpay approves KYC and verifies your production domain:
2. Switch the top Dashboard toggle to **Live Mode**.
3. Go to **Account & Settings → API Keys → Generate Live Key**.
4. Copy:
   - **Key ID** (starts with `rzp_live_`)
   - **Key Secret** (store strictly on the backend server; **never** expose in frontend code or commit to Git)

---

## 4. Environment Variables (`.env`)

Copy `.env.example` to `.env` (never commit `.env` to Git):

### Backend (`apps/api`)

```env
RAZORPAY_ENABLED=true
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your_test_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
```

### Frontend (`apps/web`)

```env
VITE_RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx
```

> **Security Notes:**
>
> - `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` are **backend-only** and must never use a `VITE_` prefix.
> - SkillSphere AI validates `RAZORPAY_KEY_ID` against `RAZORPAY_MODE` on API startup and **refuses silent fallback** between `rzp_test_*` and `rzp_live_*` keys.

---

## 5. Configure Webhook URL & Secret

1. In Razorpay Dashboard (for **Test Mode** first, then separately for **Live Mode**):
2. Navigate to **Account & Settings → Webhooks → + Add New Webhook**.
3. Set the **Webhook URL** to your publicly reachable backend endpoint:
   ```text
   https://api.your-production-domain.com/api/v1/webhooks/razorpay
   ```
   _(Alias `/api/v1/webhooks/payments` is also active and supported.)_
   > **Important:** Never register a `localhost` webhook URL in Razorpay Dashboard for staging/production. For local webhook debugging, expose port `4000` over HTTPS using a tunnel tool (e.g., ngrok or Cloudflare Tunnel) and set that temporary HTTPS URL only in Test Mode.
4. Enter a strong **Secret** (this value goes into `RAZORPAY_WEBHOOK_SECRET`).
5. Subscribe to **Active Events**:
   - `payment.captured`
   - `payment.failed`
   - `order.paid`
   - `refund.processed`
   - _(Optional)_ `payment.authorized`
6. Save the webhook.

---

## 6. Test a Payment in Test Mode

1. Ensure `.env` has `RAZORPAY_ENABLED=true`, `RAZORPAY_MODE=test`, valid `rzp_test_*` keys, and `RAZORPAY_WEBHOOK_SECRET`.
2. Restart the API and Web apps.
3. Sign in as a **Student**, open a paid course detail page, and click **Buy Course & Enroll**.
4. In the checkout modal (displaying **`RAZORPAY TEST MODE`** badge, thumbnail, original/discount/final amount), click **Proceed to Payment**.
5. In the Razorpay Standard Checkout modal, use Razorpay's official test credentials:
   - **UPI:** `success@razorpay` (or `failure@razorpay` to verify failure handling)
   - **Test Card / Netbanking / Wallet:** Follow Razorpay's [official test card details](https://razorpay.com/docs/payments/payments/test-card-details/).
6. Verify:
   - Successful payment triggers backend HMAC-SHA256 + Razorpay API payment status verification, marks the payment `captured`, enrolls the student, generates an invoice under `/billing`, notifies both student and teacher, and appears in Admin Portal → Finance.
   - Failed/cancelled payments never unlock access and show **Retry Payment** on `/payments/failure` and `/billing`.

---

## 7. Switch to Live Mode

1. Confirm your production domain is verified in the Razorpay Dashboard and Live KYC is approved.
2. Confirm your production webhook (`https://api.your-domain.com/api/v1/webhooks/razorpay`) is created in Razorpay **Live Mode** with its own live `RAZORPAY_WEBHOOK_SECRET`.
3. Update your server environment variables:
   ```env
   NODE_ENV=production
   API_URL=https://api.your-domain.com
   WEB_URL=https://your-domain.com
   RAZORPAY_ENABLED=true
   RAZORPAY_MODE=live
   RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxxx
   RAZORPAY_KEY_SECRET=your_live_key_secret
   RAZORPAY_WEBHOOK_SECRET=your_live_webhook_secret
   VITE_RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxxx
   ```
4. Rebuild the frontend (`VITE_RAZORPAY_KEY_ID` is baked at Vite build time; the backend also returns the public `keyId` per checkout order) and restart the backend API server.

---

## 8. Verify Live Payments

1. Inspect API startup logs — configuration validation will fail fast if `rzp_test_*` is accidentally used when `RAZORPAY_MODE=live` or if `API_URL` points to `localhost`.
2. Perform a low-value real-money transaction (e.g. a INR 10 test course) using UPI/Card.
3. Confirm in **Admin → Finance & Marketing → Payments**:
   - Status is `captured` with a valid `pay_*` ID and `order_*` ID.
   - Invoice matches the exact gross, discount, platform fee, and teacher net amounts.
4. Test issuing a **Full Refund** or **Partial Refund** from Admin Finance, and confirm the refund appears in the Razorpay Live Dashboard.

---

## 9. Common Configuration Errors

| Error Message                                                             | Cause & Fix                                                                                                                                         |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RAZORPAY_MODE=test cannot use a live key (rzp_live_*)`                   | You switched `RAZORPAY_MODE=test` while keeping a `rzp_live_` key ID. Update `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` together.                  |
| `RAZORPAY_MODE=live cannot use a test key (rzp_test_*)`                   | You switched `RAZORPAY_MODE=live` while keeping a `rzp_test_` key ID. Set live credentials in `.env` and restart.                                   |
| `RAZORPAY_KEY_SECRET is required when Razorpay is enabled`                | `RAZORPAY_ENABLED=true` is set, but secret is blank or still a placeholder.                                                                         |
| `Invalid webhook signature` (`401`)                                       | `RAZORPAY_WEBHOOK_SECRET` does not match the secret configured for that exact webhook in Razorpay Dashboard (Test vs Live secrets are different).   |
| `API_URL cannot point to localhost when RAZORPAY_MODE=live in production` | Production live check rejects localhost backend URLs so live webhooks are reachable over HTTPS.                                                     |
| `Unable to load Razorpay Standard Checkout script`                        | Network/ad-blocker/CSP blocked `https://checkout.razorpay.com/v1/checkout.js`. Ensure your reverse proxy or browser allows `checkout.razorpay.com`. |
