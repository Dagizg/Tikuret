# Tikuret (ትኩረት)

Tikuret is a modular monorepo for an Ethiopian ADHD education and personal-development platform.

## Workspace

- `apps/mobile` — Expo / React Native application
- `apps/admin` — Next.js CMS
- `apps/api` — Hono / Prisma API
- `packages/contracts` — shared API schemas and types
- `packages/api-client` — typed API client
- `packages/design-tokens` — brand and design values

## Local setup

Copy `apps/api/.env.example` to `apps/api/.env`, then provide PostgreSQL and Redis services.

```bash
pnpm install
docker compose up -d postgres redis
pnpm --filter @tikuret/api prisma:generate
pnpm --filter @tikuret/api prisma:migrate
pnpm dev
```

### CMS administrator

The CMS requires an account with the `ADMIN` role. Set `SEED_ADMIN_EMAIL` and
`SEED_ADMIN_PASSWORD` in your local `apps/api/.env` file, then run:

```bash
pnpm --filter @tikuret/api prisma:seed
```

Keep the password in the ignored local environment file; do not commit it. Sign
in to the CMS at `http://localhost:3000`. The CMS calls the API at
`http://localhost:4000` by default; set `NEXT_PUBLIC_API_URL` for a different
API origin and include the CMS origin in the API's `CORS_ORIGIN`.

### Mobile API connection

The Android emulator reaches the computer running the API through
`10.0.2.2`, not `localhost`. The mobile app uses that address by default on
Android. For a physical phone, copy `apps/mobile/.env.example` to
`apps/mobile/.env` and set `EXPO_PUBLIC_API_URL` to your computer's LAN IP,
for example `http://192.168.1.20:4000`. Keep the phone and computer on the same
network, allow port `4000` through the computer firewall, and restart Expo after
changing the URL.
