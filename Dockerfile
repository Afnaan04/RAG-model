FROM node:20-alpine AS builder

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

# Copy workspace manifests first for efficient dependency caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

RUN pnpm install --frozen-lockfile

# Copy source code
COPY backend ./backend
COPY frontend ./frontend

# Build frontend with relative API URL (served from same origin) and backend TypeScript
ENV VITE_API_URL=""
RUN pnpm --filter frontend build && pnpm --filter backend build

FROM node:20-alpine AS production

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

# Hugging Face Spaces runs Docker containers with UID 1000
RUN addgroup -g 1000 appgroup && adduser -u 1000 -G appgroup -s /bin/sh -D appuser

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

RUN pnpm install --prod --frozen-lockfile

COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/frontend/dist ./frontend/dist

RUN mkdir -p /app/backend/uploads /app/backend/logs \
  && chown -R 1000:1000 /app

USER 1000
WORKDIR /app/backend

ENV NODE_ENV=production
ENV PORT=7860
ENV UPLOAD_PATH=./uploads

EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:7860/health || exit 1

CMD ["node", "dist/server.js"]

