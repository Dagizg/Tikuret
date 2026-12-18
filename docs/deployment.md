# Deployment

## Services

1. PostgreSQL — system of record.
2. Redis — reserved for caching, rate limiting, and background jobs. It is not
   required for the current single-instance API behavior.
3. API — Hono server (`apps/api`), exposed on port 4000 by default.
4. CMS — Next.js (`apps/admin`), deployed behind `admin.tikuret.com`.
5. Mobile — Expo / EAS build for Android and iOS.

## Environment

API (`apps/api/.env`):

```bash
DATABASE_URL=postgresql://user:password@host:5432/tikuret
JWT_SECRET=replace-with-a-long-random-secret
JWT_REFRESH_SECRET=replace-with-a-different-long-random-secret
CORS_ORIGIN=https://admin.tikuret.com
PORT=4000
NODE_ENV=production
LOG_LEVEL=info
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=replace-with-a-strong-password
```

Admin (`apps/admin/.env`):

```bash
NEXT_PUBLIC_API_URL=https://api.tikuret.com
```

Mobile (`apps/mobile/.env`):

```bash
EXPO_PUBLIC_API_URL=https://api.tikuret.com
```

Never commit production secrets. `SEED_ADMIN_PASSWORD` is only used by the seed
script and should be rotated after initial provisioning.

## Release steps

```bash
pnpm install --frozen-lockfile
pnpm --filter @tikuret/api prisma:generate
pnpm --filter @tikuret/api prisma:deploy
pnpm build
pnpm test
```

Start the API with `node apps/api/dist/index.js` and the CMS with
`pnpm --filter @tikuret/admin start` (or the platform's Next.js runtime).

Apply the seed only when provisioning a new environment:

```bash
pnpm --filter @tikuret/api prisma:seed
```

## Production checklist

- Set strong, distinct `JWT_SECRET` and `JWT_REFRESH_SECRET` values.
- Set `NODE_ENV=production` so development email codes are never returned.
- Replace the console transactional email adapter with a real provider before
  relying on password reset, verification, or guardian consent emails.
- Move rate limiting to a shared Redis store before running more than one API
  instance.
- Restrict `CORS_ORIGIN` to the deployed CMS origin.
- Enable TLS and secure headers at the edge.
- Back up PostgreSQL and test restore procedures.
- Monitor `/health`, error rates, and authentication failures.
- Configure Expo push credentials if server push notifications are enabled;
  local reminders already work without a push service.
- Review retention and deletion requirements for sensitive reflection data.

## Mobile builds

```bash
cd apps/mobile
eas build --platform android
eas build --platform ios
```

The API URL is compiled from `EXPO_PUBLIC_API_URL`. For a physical device on a
local network, use the computer's LAN address and allow port 4000 through the
firewall. The Android emulator reaches the host through `10.0.2.2`.

## Rollback

1. Roll back the application deploy.
2. Prisma migrations are forward-only; restore the database from the most recent
   verified backup if a migration must be undone.
3. Revoke active sessions by rotating `JWT_SECRET` and clearing sessions.
