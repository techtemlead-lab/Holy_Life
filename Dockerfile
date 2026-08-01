FROM node:22-bookworm-slim AS dependencies
# Prisma OpenSSL dependencies
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json ./
RUN npm install --no-audit --no-fund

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
RUN npm run db:generate
CMD ["sh", "-c", "npm run db:deploy && if [ \"${RUN_SEED:-false}\" = \"true\" ]; then npm run db:seed; fi"]

FROM dependencies AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build?schema=public
COPY . .
RUN npm run db:generate
RUN npm run build

FROM node:22-bookworm-slim AS runner
# Prisma OpenSSL dependencies
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
