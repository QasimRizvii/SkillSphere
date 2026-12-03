# SkillSphere AI

**Learn Anything. Teach Everything. Grow Everywhere.**

SkillSphere AI is a global AI-powered learning and teaching platform. This repository is currently at **Milestone M0 (Project Initialization & Architecture Foundation)** — establishing the monorepo, shared contracts, frontend shell, Express API foundation, MongoDB connection manager, Python FastAPI AI service shell, Docker setup, and documentation.

> **Scope Note (M0):** Product features such as user authentication, courses, live classes, payments, and live LLM workflows are intentionally out of scope for M0 and will be built in subsequent milestones.

---

## Technologies

- **Monorepo & Tooling:** pnpm workspaces, TypeScript (strict mode), ESLint, Prettier, Vitest, Playwright
- **Frontend (`apps/web`):** React 19, Vite, Tailwind CSS v4, React Router, TanStack Query, Zustand, React Hook Form, Zod, Axios, Lucide React, React Testing Library
- **Backend (`apps/api`):** Node.js, Express 5, TypeScript, Mongoose (MongoDB Atlas), Zod, Pino, Helmet, CORS, Express Rate Limit, Supertest
- **AI Service (`apps/ai-service`):** Python 3.13, FastAPI, Pydantic, Uvicorn, Pytest
- **Shared Packages (`packages/*`):** `@skillsphere/shared-types`, `@skillsphere/validation`, `@skillsphere/api-contracts`
- **Infrastructure:** Docker, Docker Compose, Redis-ready integration config, GitHub Actions CI

---

## Prerequisites

- **Node.js** `>= 22.0.0`
- **pnpm** `>= 9.0.0`
- **Python** `>= 3.12` (with `pip` and `venv`)
- **MongoDB** (MongoDB Atlas URI or local MongoDB instance; optional for running unit tests/builds)
- **Docker & Docker Compose** (optional, for containerized local development)

---

## Installation

1. **Install JavaScript/TypeScript workspace dependencies:**

   ```bash
   pnpm install
   ```

2. **Build shared packages:**

   ```bash
   pnpm build:packages
   ```

3. **Set up the Python AI service virtual environment:**

   ```bash
   cd apps/ai-service
   python -m venv .venv
   # Windows PowerShell:
   .venv\Scripts\Activate.ps1
   # macOS/Linux:
   # source .venv/bin/activate
   pip install -r requirements.txt
   ```

---

## Environment Configuration

Copy `.env.example` to `.env` at the repository root and customize values for your environment:

```bash
cp .env.example .env
```

Never commit `.env` files or real credentials to version control. See [docs/SECURITY.md](docs/SECURITY.md) for secret management guidelines.

---

## Development Commands

From the repository root:

- **Start Web & API together:** `pnpm dev`
- **Start Web only:** `pnpm dev:web` (`http://localhost:5173`)
- **Start API only:** `pnpm dev:api` (`http://localhost:4000`)
- **Start Python AI Service:**

  ```bash
  cd apps/ai-service
  uvicorn app.main:app --reload --port 8000
  ```

- **Run via Docker Compose (optional):**

  ```bash
  docker compose -f infrastructure/docker/docker-compose.yml up --build
  # Include optional local MongoDB and Redis containers:
  docker compose -f infrastructure/docker/docker-compose.yml --profile local-infra up --build
  ```

---

## Testing & Verification

- **Run all workspace unit/API tests:** `pnpm test`
- **Run TypeScript checks across all packages/apps:** `pnpm typecheck`
- **Run ESLint:** `pnpm lint`
- **Check formatting:** `pnpm format:check` (or `pnpm format` to apply)
- **Run Python AI service tests:**

  ```bash
  cd apps/ai-service
  pytest
  ```

- **E2E tests (Playwright configured for future milestones):** `pnpm test:e2e`

---

## Build Instructions

Build all shared packages, the Express API, and the Vite frontend:

```bash
pnpm build
```

---

## Documentation Index

- [Product Requirements Overview](docs/PRD.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Architecture](docs/DATABASE.md)
- [API Specification](docs/API.md)
- [Security Foundation](docs/SECURITY.md)
- [Development Guide](docs/DEVELOPMENT.md)
- [Deployment Architecture](docs/DEPLOYMENT.md)
