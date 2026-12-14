FROM node:22-alpine AS deps
RUN corepack enable
WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/admin/package.json apps/admin/package.json
COPY packages/design-tokens/package.json packages/design-tokens/package.json
RUN pnpm install --filter @tikuret/admin... --frozen-lockfile

FROM deps AS build
COPY apps/admin apps/admin
COPY packages/design-tokens packages/design-tokens
RUN pnpm --filter @tikuret/admin build
EXPOSE 3000
CMD ["pnpm", "--filter", "@tikuret/admin", "start"]
