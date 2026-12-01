
# syntax=docker/dockerfile:1

FROM node:22-alpine AS backend-base

WORKDIR /workspace

RUN corepack enable && \
    corepack prepare pnpm@11.22.0 --activate

# Workspace configuration
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

# Frontend workspace
COPY apps/web/package.json apps/web/package.json

# Shared packages
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/demo-fixtures/package.json packages/demo-fixtures/package.json
COPY packages/service-kit/package.json packages/service-kit/package.json

# Backend services
COPY services/identity/package.json services/identity/package.json
COPY services/core/package.json services/core/package.json
COPY services/media/package.json services/media/package.json
COPY services/billing/package.json services/billing/package.json

# Install dependencies with persistent BuildKit cache
RUN --mount=type=cache,id=learnix-pnpm-v11,target=/root/.local/share/pnpm/store,sharing=locked \
    pnpm install \
    --frozen-lockfile \
    --prod=false

# Copy application source
COPY . .

# Generate Prisma clients
RUN pnpm db:generate

# ==========================================
# Identity Service
# ==========================================
FROM backend-base AS identity

ENV NODE_ENV=production

RUN pnpm --filter @learnix/identity... build

USER node

CMD ["pnpm", "--filter", "@learnix/identity", "start"]

# ==========================================
# Core LMS Service
# ==========================================
FROM backend-base AS core

ENV NODE_ENV=production

RUN pnpm --filter @learnix/core... build

USER node

CMD ["pnpm", "--filter", "@learnix/core", "start"]

# ==========================================
# Media Service
# ==========================================
FROM backend-base AS media

ENV NODE_ENV=production

RUN apk add --no-cache ffmpeg

RUN pnpm --filter @learnix/media... build

RUN mkdir -p /var/lib/learnix/media && \
    chown -R node:node /var/lib/learnix/media

USER node

CMD ["pnpm", "--filter", "@learnix/media", "start"]

# ==========================================
# Billing Service
# ==========================================
FROM backend-base AS billing

ENV NODE_ENV=production

RUN pnpm --filter @learnix/billing... build

USER node

CMD ["pnpm", "--filter", "@learnix/billing", "start"]
