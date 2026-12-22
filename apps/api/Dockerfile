FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/api/package.json apps/api/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/contracts/src packages/contracts/src
RUN pnpm install --filter @tikuret/api... --frozen-lockfile
COPY apps/api apps/api
COPY packages/contracts packages/contracts
# The seed reads the curriculum from the monorepo root (../../lesons.md).
COPY lesons.md lesons.md
# prisma generate reads prisma.config.ts, which needs a DATABASE_URL.
# The value is only for the build step; the container gets the real URL at run time.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm --filter @tikuret/api prisma:generate
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm --filter @tikuret/api build
EXPOSE 4000
CMD ["node", "apps/api/dist/index.js"]
