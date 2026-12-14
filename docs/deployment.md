# Deployment

1. Supply PostgreSQL and Redis.
2. Set `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, and seed credentials.
3. Deploy migrations with `pnpm --filter @tikuret/api prisma:deploy`.
4. Start the API container.
5. Deploy the CMS container behind `admin.tikuret.com`.
6. Build the native mobile app with Expo EAS.

Never commit production secrets.
