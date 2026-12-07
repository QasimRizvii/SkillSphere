# Deployment Architecture & Launch Runbook — SkillSphere AI

## 1. Production Architecture Diagram

```mermaid
flowchart LR
  User["Browser (Learner / Teacher / Admin)"] -->|HTTPS + WSS| Edge["CDN / Nginx Reverse Proxy (TLS 1.3)"]
  Edge -->|Static SPA Assets| Web["apps/web (React + Vite Production Bundle)"]
  Edge -->|/api/v1 & /socket.io| Api["apps/api (Node 22 + Express 5 + Socket.IO)"]
  Api -->|Internal X-Internal-Service-Key| Ai["apps/ai-service (Python 3.13 + FastAPI)"]
  Ai -->|HTTPS API_KEY| Llm["Configured LLM Provider (or FallbackDeterministicProvider)"]
  Api -->|TLS + SCRAM| Mongo["MongoDB Atlas (skillsphere_ai)"]
  Api -->|TLS| Redis["Managed Redis (Caching / Rate Limit / PubSub)"]
  Api -->|Orders & Signed Webhooks| Pay["Payment Gateway (Sandbox / Razorpay / Stripe)"]
  Api -->|Room Tokens| Video["Live Video Provider (Sandbox / Jitsi / LiveKit / Daily)"]
```

## 2. Environment Separation

- **Local Development:** Local `.env` (never committed) or `infrastructure/docker/docker-compose.yml` (`PAYMENT_PROVIDER=sandbox`, `LIVE_VIDEO_PROVIDER=sandbox`, `AI_PROVIDER=none`).
- **Staging:** Isolated MongoDB Atlas cluster, HTTPS origins, staging secrets manager, webhook sandbox testing, and CI build validation.
- **Production:** Dedicated secrets manager, `NODE_ENV=production` (enables HSTS, disables FastAPI Swagger `/docs`, suppresses stack traces), explicit `CORS_ORIGINS` (never `*`), and verified readiness checks (`/api/v1/health/ready`).

## 3. Production Environment Variable Guide

### `apps/web` (Build-Time Vite Variables)

| Variable       | Purpose                                                | Production Requirement                  |
| :------------- | :----------------------------------------------------- | :-------------------------------------- |
| `VITE_API_URL` | Public API base URL (`https://api.example.com/api/v1`) | Must use `https://` matching API domain |

### `apps/api` (Runtime Secret & Service Config)

| Variable                                                                             | Purpose                                                          | Production Requirement                                            |
| :----------------------------------------------------------------------------------- | :--------------------------------------------------------------- | :---------------------------------------------------------------- |
| `NODE_ENV`                                                                           | Runtime mode                                                     | Must be `production`                                              |
| `PORT`                                                                               | HTTP listener port                                               | Default `4000` behind reverse proxy                               |
| `WEB_URL` / `API_URL`                                                                | Canonical frontend and backend URLs                              | Explicit HTTPS URLs                                               |
| `CORS_ORIGINS`                                                                       | Comma-separated allowed browser origins                          | Explicit origins only; `*` rejected at startup                    |
| `MONGODB_URI` / `MONGODB_DB_NAME`                                                    | MongoDB Atlas SRV connection string & DB (`skillsphere_ai`)      | Atlas cluster with IP allowlist / VPC peering                     |
| `REDIS_URL`                                                                          | Managed Redis connection string                                  | TLS Redis URL in managed VPC                                      |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SESSION_SECRET`                          | Cryptographic token/session signing secrets                      | 64+ random hex chars, never template values                       |
| `COOKIE_DOMAIN`                                                                      | Refresh cookie domain scope                                      | Set to root web/API domain in multi-subdomain setups              |
| `AI_SERVICE_URL` / `AI_SERVICE_INTERNAL_SECRET`                                      | Private FastAPI AI sidecar URL & shared secret                   | Internal network URL + 32+ char secret                            |
| `LIVE_VIDEO_PROVIDER`, `LIVE_VIDEO_BASE_URL`, `LIVE_VIDEO_ROOM_SECRET`               | Live classroom provider (`sandbox`, `jitsi`, `livekit`, `daily`) | Provider credentials via secrets manager                          |
| `PAYMENT_PROVIDER`, `PAYMENT_KEY_ID`, `PAYMENT_KEY_SECRET`, `PAYMENT_WEBHOOK_SECRET` | Payment gateway (`sandbox`, `razorpay`, `stripe`)                | **Keep `sandbox` until super admin approves live key activation** |

### `apps/ai-service` (Internal Python FastAPI Sidecar)

| Variable                                                        | Purpose                                                      | Production Requirement                    |
| :-------------------------------------------------------------- | :----------------------------------------------------------- | :---------------------------------------- |
| `NODE_ENV`                                                      | Runtime mode (`production` hides `/docs`)                    | Must be `production`                      |
| `AI_SERVICE_PORT`                                               | Uvicorn listener port (`8000`)                               | Internal port only; not internet-exposed  |
| `AI_SERVICE_INTERNAL_SECRET`                                    | Shared HMAC/header secret verified on `/internal/v1/*`       | Must match `apps/api` secret              |
| `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, `AI_PROVIDER_BASE_URL` | Upstream LLM config (`none` triggers deterministic fallback) | Loaded strictly from runtime secret store |

## 4. Build & Container Verification Commands

1. `pnpm install`
2. `node infrastructure/scripts/secret-scan.mjs` (must exit `0`)
3. `pnpm build` (compiles `packages/*`, `apps/api`, and Vite production bundle `apps/web`)
4. `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test`
5. `pnpm test:e2e` (Playwright E2E Chromium suite against local test API + Vite web)
6. `pytest` inside `apps/ai-service`

## 5. MongoDB Atlas Automated Backup & Point-in-Time Recovery (PITR) Runbook

1. **Cluster Tier & Continuous Backups:**
   - Enable Atlas **Cloud Backups** (`M10+` cluster in production) with **Point-in-Time Recovery (Continuous Cloud Backup)** enabled so transactions (`payments`, `enrollments`, `subscriptions`, `payouts`, `certificates`) can be restored to any second within the retention window.
   - Configure snapshot policy: every 6 hours (7 days retention), daily (30 days retention), monthly (12 months retention).
2. **Pre-Release Snapshot Before Schema/Data Migrations:**
   - Trigger an on-demand Atlas snapshot before deploying schema or billing settings changes.
3. **Restore Verification Drill (Quarterly):**
   - Restore the latest snapshot to an isolated staging cluster (`skillsphere_restore_drill`), start `apps/api` staging pointed to it, confirm `GET /api/v1/health/ready` returns `200`, and verify document counts across `users`, `courses`, `enrollments`, `payments`, and `certificates`.

## 6. Production Smoke-Test & Launch Checklist

- [ ] **Secrets & Repo Hygiene:** `node infrastructure/scripts/secret-scan.mjs` exits `0`; zero `.env` files or private keys committed to Git.
- [ ] **TLS & Headers:** Reverse proxy enforces HTTPS (`TLS 1.2+`); `GET /api/v1/health` returns `Content-Security-Policy`, `Strict-Transport-Security` (in prod), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy`.
- [ ] **Readiness Probe:** `GET /api/v1/health/ready` returns `200` with `database.status: "healthy"` and `aiService.status: "healthy"`.
- [ ] **CORS Isolation:** Browser preflight from an unapproved origin fails with `403`, never returning `Access-Control-Allow-Origin: *`.
- [ ] **Auth & RBAC Smoke Check:** Register -> verify email -> login -> refresh cookie rotation -> logout revokes session; non-teacher receives `403` on `/api/v1/teacher/courses`; non-admin receives `403` on `/api/v1/admin/*`.
- [ ] **Legal & Policy Pages Active:** `/terms`, `/privacy`, `/refund-policy`, `/teacher-agreement`, `/copyright-policy`, and `/institutional` load cleanly with SEO metadata.
- [ ] **Live Payment Activation Gate (Super Admin Sign-Off Required):** Confirm `PAYMENT_PROVIDER=sandbox` in initial staging verification; **do NOT switch `PAYMENT_PROVIDER` to `razorpay`/`stripe` with live merchant keys until the primary Super Admin explicitly approves live commercial launch and webhook endpoint URLs are registered in the gateway dashboard.**
