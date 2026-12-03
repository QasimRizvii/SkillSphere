# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/validation/package.json packages/validation/
COPY packages/api-contracts/package.json packages/api-contracts/
COPY apps/api/package.json apps/api/

RUN pnpm install --filter @skillsphere/api... --frozen-lockfile=false

COPY packages/ packages/
COPY apps/api/ apps/api/

RUN pnpm --filter @skillsphere/api... build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

RUN addgroup -S skillsphere && adduser -S skillsphere -G skillsphere

COPY --from=builder --chown=skillsphere:skillsphere /app/node_modules ./node_modules
COPY --from=builder --chown=skillsphere:skillsphere /app/packages ./packages
COPY --from=builder --chown=skillsphere:skillsphere /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=skillsphere:skillsphere /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder --chown=skillsphere:skillsphere /app/apps/api/package.json ./apps/api/package.json

USER skillsphere
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/v1/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/api/dist/server.js"]

