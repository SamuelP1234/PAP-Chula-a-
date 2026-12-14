# Build a partir da raiz do monorepo:
#   docker build -f apps/backend/Dockerfile -t chula-backend .
FROM node:22-alpine AS build
RUN apk add --no-cache openssl python3 make g++
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/shared-validation/package.json packages/shared-validation/package.json
COPY packages/design-tokens/package.json packages/design-tokens/package.json
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter './packages/**' build \
 && pnpm --filter @chula/backend exec prisma generate \
 && pnpm --filter @chula/backend build

FROM node:22-alpine AS runtime
RUN apk add --no-cache openssl && corepack enable
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app /app
WORKDIR /app/apps/backend
EXPOSE 3000
# Migrações pendentes à entrada; depois arranca a API compilada.
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && node dist/main.js"]
