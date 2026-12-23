# syntax=docker/dockerfile:1.7
ARG NODE_IMAGE=node:22.23.2-trixie-slim

FROM ${NODE_IMAGE} AS os-security
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
    && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

FROM os-security AS dependencies
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM dependencies AS migrator
WORKDIR /app
ENV DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build?schema=public
# Keep the migration image stable when ordinary application files change.
# Only Prisma assets and the small set of seed dependencies are included.
COPY prisma.config.ts ./
COPY prisma ./prisma
COPY src/lib/auth/crypto.ts ./src/lib/auth/crypto.ts
COPY src/lib/auth/normalize.ts ./src/lib/auth/normalize.ts
COPY src/lib/rbac/catalog.ts ./src/lib/rbac/catalog.ts
COPY src/lib/cms/types.ts ./src/lib/cms/types.ts
COPY src/lib/cms/defaults.ts ./src/lib/cms/defaults.ts
RUN npm run db:generate \
    && rm -rf \
      /usr/local/lib/node_modules/npm \
      /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm \
      /usr/local/bin/npx \
      /usr/local/bin/corepack \
      /usr/local/bin/yarn \
      /usr/local/bin/pnpm
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && if [ \"${RUN_SEED:-false}\" = \"true\" ]; then ./node_modules/.bin/tsx prisma/seed.ts; fi"]

FROM dependencies AS builder
WORKDIR /app
ARG BUILD_CPUS=2
ARG BUILD_MAX_OLD_SPACE_MB=2048
ARG SKIP_TYPECHECK=false
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build?schema=public
ENV NEXT_BUILD_CPUS=${BUILD_CPUS}
ENV NEXT_SKIP_TYPECHECK=${SKIP_TYPECHECK}
ENV RAYON_NUM_THREADS=${BUILD_CPUS}
ENV TOKIO_WORKER_THREADS=${BUILD_CPUS}
ENV SWC_MINIFY_THREADS=${BUILD_CPUS}
ENV GOMAXPROCS=${BUILD_CPUS}
ENV UV_THREADPOOL_SIZE=${BUILD_CPUS}
ENV NODE_OPTIONS="--max-old-space-size=${BUILD_MAX_OLD_SPACE_MB}"
COPY prisma.config.ts ./
COPY prisma ./prisma
RUN npm run db:generate
COPY . .
RUN --mount=type=cache,target=/app/.next/cache npm run build

FROM os-security AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs \
    && rm -rf \
      /usr/local/lib/node_modules/npm \
      /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm \
      /usr/local/bin/npx \
      /usr/local/bin/corepack \
      /usr/local/bin/yarn \
      /usr/local/bin/pnpm
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/harfbuzzjs/hb.wasm ./node_modules/harfbuzzjs/hb.wasm
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
