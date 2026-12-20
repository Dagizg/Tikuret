FROM node:22-alpine AS deps
RUN corepack enable
WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/admin/package.json apps/admin/package.json
COPY packages/design-tokens/package.json packages/design-tokens/package.json
RUN pnpm install --filter @tikuret/admin... --frozen-lockfile

FROM deps AS build
ARG NEXT_PUBLIC_API_URL=https://tikuret.yejsira.com
ARG NEXT_PUBLIC_ADMIN_BASE_PATH=/admin
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_ADMIN_BASE_PATH=$NEXT_PUBLIC_ADMIN_BASE_PATH
COPY apps/admin apps/admin
COPY packages/design-tokens packages/design-tokens
RUN pnpm --filter @tikuret/admin build
EXPOSE 3000
CMD ["pnpm", "--filter", "@tikuret/admin", "start"]
