# Multi-stage production image for Farm Friends 2.
# Serves the landing site at "/", the game at "/jogar/", Better Auth at "/api/auth/*",
# Colyseus rooms at "/rooms", and the health check at "/health" on a single port (default 2567).
#
# Build from the repository root:
#   docker build -f deploy/Dockerfile -t farm-friends-2 .

FROM node:22-slim AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app

FROM base AS builder
RUN apt-get update && apt-get install -y --no-install-recommends webp && rm -rf /var/lib/apt/lists/*
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json tsconfig.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/client/package.json ./apps/client/
COPY apps/server/package.json ./apps/server/
COPY apps/site/package.json ./apps/site/
RUN pnpm install --frozen-lockfile

COPY packages/shared ./packages/shared
COPY apps/client ./apps/client
COPY apps/server ./apps/server
COPY apps/site ./apps/site
COPY maps ./maps
RUN --mount=type=cache,target=/app/apps/client/node_modules/.cache/webp pnpm build:deploy

FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/client/package.json ./apps/client/
COPY apps/server/package.json ./apps/server/
COPY apps/site/package.json ./apps/site/
RUN pnpm install --frozen-lockfile --prod --filter @ff2/server...

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=2567

COPY --from=prod-deps /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/apps/server/package.json ./apps/server/package.json
COPY --from=prod-deps /app/apps/server/node_modules ./apps/server/node_modules

# Everything the bundled server reads at runtime (see apps/server/src/paths.ts).
COPY --from=builder /app/apps/server/dist ./apps/server/dist
COPY --from=builder /app/apps/server/drizzle ./apps/server/drizzle
COPY --from=builder /app/apps/client/dist ./apps/client/dist
COPY --from=builder /app/apps/client/public/assets/atelier/tiles/chao.json ./apps/client/public/assets/atelier/tiles/chao.json
COPY --from=builder /app/apps/site/dist ./apps/site/dist
COPY --from=builder /app/maps ./maps

USER node
EXPOSE 2567
# SIGTERM lets the server flush every dirty farm to Postgres before exiting.
STOPSIGNAL SIGTERM

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 2567) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/server/dist/main.mjs"]
