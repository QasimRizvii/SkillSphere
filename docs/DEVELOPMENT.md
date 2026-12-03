# Development Guide — SkillSphere AI

## 1. Local Setup

1. Install Node.js `>= 22`, pnpm `>= 9`, and Python `>= 3.12`.
2. Run `pnpm install` from `skillsphere-ai/`.
3. Run `pnpm build:packages` so `@skillsphere/*` compiled outputs exist before running standalone typechecks or builds.
4. Copy `.env.example` to `.env` and set local values (e.g., `MONGODB_URI` if testing live DB health).
5. Create a Python virtual environment in `apps/ai-service/` and install `requirements.txt`.

## 2. Branch Conventions

- `main` — Production-ready release branch
- `develop` — Integration branch for completed milestone features
- `feat/<milestone>-<short-description>` — Feature development
- `fix/<short-description>` — Bug fixes
- `chore/<short-description>` — Tooling, dependencies, documentation

## 3. Coding Standards

- **TypeScript:** Strict mode everywhere; avoid `any`; prefer `type-only` imports (`consistent-type-imports`).
- **Formatting & Linting:** Prettier (`.prettierrc`) and ESLint (`eslint.config.mjs`) run across all JS/TS packages.
- **Shared Contracts:** Define cross-service DTOs and Zod schemas in `packages/` rather than duplicating types across `apps/web` and `apps/api`.
- **Python:** Type annotations on public functions and Pydantic models for request/response schemas.

## 4. Testing Workflow

- **Frontend (`apps/web`):** Vitest + React Testing Library (`pnpm --filter @skillsphere/web test`)
- **Backend (`apps/api`):** Vitest + Supertest (`pnpm --filter @skillsphere/api test`)
- **Shared Packages (`packages/*`):** Vitest unit tests (`pnpm test`)
- **AI Service (`apps/ai-service`):** Pytest (`pytest` inside `apps/ai-service`)
- **E2E (M1+):** Playwright configured via `playwright.config.ts` (`pnpm test:e2e`)
