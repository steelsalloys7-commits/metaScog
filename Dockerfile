# Stage 1: Build client (dist/client) & server (dist/server) with inline contract check
FROM node:22-alpine AS builder
WORKDIR /workspace

ENV NEEDLE_TELEMETRY=0 \
    DO_NOT_TRACK=1 \
    SCANLOG_DEBUG=0

COPY package.json tsconfig.json tsconfig.server.json vite.config.ts index.html ./
COPY contracts ./contracts
COPY proto ./proto
COPY scripts/inline-scan-contracts.mjs ./scripts/inline-scan-contracts.mjs
COPY server.ts ./
COPY src ./src

RUN npm install --no-audit --no-fund && \
    npm run build

# Stage 2: Minimal non-root production runtime (plain Node.js, zero build tools)
FROM node:22-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NEEDLE_TELEMETRY=0 \
    DO_NOT_TRACK=1 \
    SCANLOG_DEBUG=0 \
    HOST=0.0.0.0 \
    PORT=8080

COPY package.json ./
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund && \
    npm cache clean --force

COPY --from=builder --chown=node:node /workspace/dist ./dist
COPY --from=builder --chown=node:node /workspace/contracts ./contracts
COPY --from=builder --chown=node:node /workspace/proto ./proto

USER node
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server/server.js"]
