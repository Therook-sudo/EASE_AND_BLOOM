# syntax=docker/dockerfile:1.4
# Multi-stage optimized Dockerfile for NestJS API
FROM node:20-alpine AS base

# Install openssl for Prisma on Alpine
RUN apk add --no-cache openssl libc6-compat
WORKDIR /app

# Stage 1: Install all dependencies (cached via BuildKit)
FROM base AS deps
COPY package.json package-lock.json* ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --prefer-offline --no-audit --no-fund

# Stage 2: Build NestJS application and generate Prisma client
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY apps/api ./apps/api

ENV NODE_ENV=production
RUN npx prisma generate --schema=apps/api/prisma/schema.prisma
RUN npm run build --workspace=apps/api

# Stage 3: Slim production runner
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

# Reuse node_modules from deps stage (fast, zero re-download)
COPY package.json package-lock.json* ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY --from=deps /app/node_modules ./node_modules

# Copy compiled application code and Prisma artifacts
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

# Run as the unprivileged user shipped with the Node image
USER node

EXPOSE 4000

CMD ["node", "apps/api/dist/main"]
