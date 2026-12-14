# Architecture

Tikuret is a pnpm/Turborepo modular monolith:

- `apps/mobile`: Expo native client with Expo Router and local state.
- `apps/admin`: Next.js App Router CMS. It calls only the Hono API for business operations.
- `apps/api`: Hono REST API with Prisma/PostgreSQL.
- `packages/contracts`: Zod validation and shared request types.
- `packages/api-client`: typed fetch client.
- `packages/design-tokens`: shared brand values.

PostgreSQL is the system of record. Redis is reserved for caching and BullMQ jobs. Mobile data synchronization uses versioned `SyncOperation` records.
