# Architecture — SkillSphere AI

## 1. Monorepo Architecture

SkillSphere AI uses a **pnpm workspace monorepo** separating deployable applications (`apps/`) from shared internal libraries (`packages/`):

```text
skillsphere-ai/
├── apps/
│   ├── web/          # React + TypeScript + Vite SPA
│   ├── api/          # Node.js + Express + TypeScript core API
│   └── ai-service/   # Python + FastAPI + Pydantic AI microservice
├── packages/
│   ├── shared-types/ # Shared TypeScript interfaces & response envelopes
│   ├── validation/   # Reusable Zod validation primitives
│   └── api-contracts/# Shared endpoint paths & contract schemas
├── infrastructure/   # Docker Compose, nginx config, deployment & scripts
└── docs/             # Architecture, database, API, security, dev & deploy docs
```

## 2. Service Responsibilities

### Frontend (`apps/web`)

- Client-side UI, routing, state management (TanStack Query for server state; Zustand strictly for global UI state), form handling (React Hook Form + Zod), and typed API communication via Axios.
- Consumes `@skillsphere/shared-types`, `@skillsphere/validation`, and `@skillsphere/api-contracts`.

### Core Backend API (`apps/api`)

- Owns domain business logic, authentication/authorization (M1+), persistence in MongoDB (`skillsphere_ai`), rate limiting, request validation, structured logging (Pino), and external integrations (Redis, payments, storage, AI service orchestration).
- Exposes versioned REST endpoints under `/api/v1`.

### AI Service (`apps/ai-service`)

- Dedicated Python FastAPI microservice isolating LLM provider adapters, prompt templates, retrieval pipelines (RAG), and AI domain services (roadmaps, conversational tutor, quiz generation, recommendations, learning analytics).
- Runs independently so Python AI/ML ecosystems scale cleanly without blocking the Node.js event loop.

## 3. Inter-Service Communication

- **Browser → API:** HTTPS JSON over `/api/v1/*` using Axios with CORS allowlisting and credential support.
- **API → MongoDB Atlas:** Mongoose connection pool targeting database `skillsphere_ai`.
- **API → AI Service (M3+):** Internal HTTP/JSON calls from `apps/api` to `AI_SERVICE_URL` with request ID correlation and `X-Internal-Service-Key`; the browser never calls the AI service directly or holds AI provider secrets.
- **API → Redis (M1+):** Configured via `REDIS_URL` for distributed rate limiting, caching, and background job queues.

## 4. Key Architectural Decisions

1. **Compiled Shared Packages:** `packages/*` emit standard ESM `.js` + `.d.ts` artifacts via `tsc`, allowing both Vite (`bundler` resolution) and Node (`NodeNext` resolution) to consume shared packages cleanly.
2. **Real Health & Readiness Reporting:** `/api/v1/health` (liveness), `/api/v1/health/database`, and `/api/v1/health/ready` (DB + AI sidecar readiness) report actual runtime state (`503` when MongoDB is disconnected) rather than stubbing success.
3. **Strict Environment Validation & Sandbox Defaults:** `apps/api` (Zod) and `apps/ai-service` (Pydantic Settings) fail fast on placeholder auth secrets outside `test` mode while defaulting external payment (`PAYMENT_PROVIDER=sandbox`), live classroom (`LIVE_VIDEO_PROVIDER=sandbox`), and fallback AI providers cleanly for deterministic local development and E2E testing.
4. **Code-Split Frontend & Governance Surface (`apps/web`):** Heavy authenticated studio, AI Hub, live classroom, player, billing, and admin consoles plus all legal/governance pages (`/terms`, `/privacy`, `/refund-policy`, `/teacher-agreement`, `/copyright-policy`, `/institutional`) are lazy-loaded via `React.lazy` + `Suspense` with manual vendor chunk splitting (`react-vendor`, `state-vendor`, `realtime-vendor`, `icons-vendor`).
