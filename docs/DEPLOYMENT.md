# Deployment Architecture — SkillSphere AI

## 1. Planned Target Topology

- **`apps/web`:** Built as static assets (`vite build`) and served via CDN or containerized Nginx (`apps/web/Dockerfile` using unprivileged `nginxinc/nginx-unprivileged` on port `8080`).
- **`apps/api`:** Containerized Node.js 22 runtime (`apps/api/Dockerfile`, non-root `skillsphere` user) behind a TLS-terminating reverse proxy / load balancer.
- **`apps/ai-service`:** Containerized Python 3.13 + Uvicorn/FastAPI service (`apps/ai-service/Dockerfile`, non-root `skillsphere` user) deployed on an internal network reachable by `apps/api`.
- **Stateful Managed Services:**
  - **MongoDB Atlas:** Primary database cluster (`skillsphere_ai`) with automated backups and IP allowlisting / VPC peering.
  - **Redis:** Managed Redis for caching, distributed rate limiting, and future job queues.

## 2. Environment Separation

- **Local Development:** Local `.env` or Docker Compose (`infrastructure/docker/docker-compose.yml`), optional `local-infra` profile for local MongoDB/Redis.
- **Staging:** Isolated MongoDB Atlas cluster, staging secrets, production-like TLS and CORS configuration.
- **Production:** Dedicated secrets manager, `NODE_ENV=production` (disables FastAPI `/docs` and suppresses internal error details), automated health checks, and CI gating.

## 3. Build Requirements

1. `pnpm install`
2. `pnpm build` (compiles `packages/*`, `apps/api`, and `apps/web` with `VITE_API_URL` set for the target environment)
3. Docker images built from the monorepo root context so workspace dependencies resolve cleanly.

## 4. Deployment Considerations

- Zero secrets baked into Docker images; inject all runtime configuration via environment variables/secrets manager.
- Configure graceful shutdown timeouts (`SIGTERM`) to let in-flight HTTP requests and Mongoose connections drain cleanly.
- Do not expose MongoDB, Redis, or internal AI service ports directly to the public internet in production.
