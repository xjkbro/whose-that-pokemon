# Production image for Dokploy (or any Docker host).
# Mount a volume at /app/data so the Hall of Fame database survives redeploys.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
# Build tools, only in case better-sqlite3 has to compile itself (normally a prebuilt binary is used).
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATA_DIR=/app/data

# sqlite3 is for the `hof` admin command in the container terminal.
RUN apt-get update && apt-get install -y --no-install-recommends sqlite3 && rm -rf /var/lib/apt/lists/* \
 && groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs --home /app nextjs \
 && mkdir -p .next/cache data \
 && chown -R nextjs:nodejs .next data

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --chmod=755 bin/hof /usr/local/bin/hof

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
