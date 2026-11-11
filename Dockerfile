# barnameh-pay — ONE image, two services (web + worker) — overview.md
# Multi-stage build → Next.js standalone output, non-root user.

# ---- deps: install all (dev deps needed for build) ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- build: prisma generate + next build (standalone) ----
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# DATABASE_URL is only needed at runtime; a dummy value keeps prisma generate happy.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN npx prisma generate && npm run build

# ---- runner: standalone web server + worker in the same image ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

RUN addgroup -S app && adduser -S app -G app

# Next standalone server + static assets
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public

# Prisma client engines + schema (worker / migrate deploy)
COPY --from=build --chown=app:app /app/node_modules/prisma ./node_modules/prisma
COPY --from=build --chown=app:app /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=build --chown=app:app /app/prisma ./prisma
COPY --from=build --chown=app:app /app/node_modules/.prisma ./node_modules/.prisma

# Worker entrypoint
COPY --chown=app:app workers/worker.mjs ./workers/worker.mjs

USER app
EXPOSE 3000

# Default: web server. The worker service overrides the command (docker-compose.prod.yml).
CMD ["node", "server.js"]
