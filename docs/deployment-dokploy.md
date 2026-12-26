# Deploy on Dokploy — tikuret.com

This guide deploys the web app, the CMS and the API to Dokploy at
`https://deploy.appsera.et`, on the domain `https://tikuret.com`.

Dokploy runs `docker-compose.dokploy.yml`. Dokploy adds the routing and the
TLS certificate. You do not edit Nginx or Traefik for the domain.

The stack has five services:

| Service | Role | Port inside Docker |
| --- | --- | --- |
| `web` | Learner web app, plus proxy for `/api` and `/admin` | 80 |
| `tikuret-admin` | Next.js CMS at `/admin` | 3000 |
| `tikuret-api` | Hono API at `/api` | 4000 |
| `postgres` | Database | 5432 |
| `redis` | Cache | 6379 |

Only `web` receives public traffic. It sends `/api/` to `api` and `/admin` to
`admin` by service name inside the Compose network.

---

## 1. Point DNS to the Dokploy server

At your DNS provider, add:

- `A` record for `tikuret.com` to the public IPv4 of the Dokploy server.
- `A` record for `www.tikuret.com` to the same IPv4.
- `A` record for `app.tikuret.com` to the same IPv4 (for the mobile web app).

If you use Cloudflare, set the proxy on and SSL/TLS mode **Full (strict)**.
Do not use **Flexible**; it causes a redirect loop.

---

## 2. Prepare Resend

The API sends verification, password reset and guardian consent codes through
Resend.

1. Add `tikuret.com` in Resend **Domains**.
2. Put the SPF, DKIM and DMARC records in DNS. Wait for **Verified**.
3. Create an API key with send access. It starts with `re_`.

---

## 3. Create the Compose service in Dokploy

1. Open `https://deploy.appsera.et` and sign in.
2. Choose **Create Service** > **Compose**.
3. Connect your Git provider and select this repository and branch.
4. Set **Compose Path** to `docker-compose.dokploy.yml`.
5. Set **Base Directory** to `/` (the repository root).

Keep **Isolated Deployment** off, unless you know that you need it. Dokploy
attaches `dokploy-network` to the routed service.

---

## 4. Add the environment variables

Open the **Environment** tab and paste this block with your own values:

```bash
APP_ORIGIN=https://tikuret.com
POSTGRES_DB=tikuret
POSTGRES_USER=tikuret
POSTGRES_PASSWORD=<strong database password>

JWT_SECRET=<openssl rand -hex 32>
JWT_REFRESH_SECRET=<a different openssl rand -hex 32>

RESEND_API_KEY=re_<your key>
EMAIL_FROM=Tikuret <noreply@tikuret.com>

SEED_ADMIN_EMAIL=<your admin email>
SEED_ADMIN_PASSWORD=<strong admin password>
SEED_USER_EMAIL=user@tikuret.com
SEED_USER_PASSWORD=user123
```

`APP_ORIGIN` is used for CORS and for the API URL in the CMS and the learner
web build. Keep it at `https://tikuret.com` and do not add `/api`.
The compose file also allows `https://app.tikuret.com` for CORS so the mobile
web app can call the API from that host.

Use `openssl rand -hex 32` for each secret. Do not reuse the local
`admin@tikuret.com` / `admin123` values.

---

## 5. Add the domains

Open the **Domains** tab and add two records:

| Host | Service | Container port | HTTPS |
| --- | --- | --- | --- |
| `tikuret.com` | `web` | 80 | on, Let's Encrypt |
| `www.tikuret.com` | `web` | 80 | on, Let's Encrypt |
| `app.tikuret.com` | `web` | 80 | on, Let's Encrypt |

The `web` container serves the marketing site on `www.tikuret.com` and the
learner web app on `tikuret.com` and `app.tikuret.com`.

Domain changes need a new deploy before Traefik reads them.

---

## 6. Deploy

Click **Deploy**. Dokploy builds three images from this commit and starts the
five containers. The API runs `prisma migrate deploy` before it starts.

Watch the **Deployments** log. Wait until all services are healthy.

---

## 7. Seed the database once

Open the `tikuret-api` service terminal in Dokploy (or use the Compose terminal) and
run:

```bash
pnpm --filter @tikuret/api prisma:seed
```

This loads the modules and lessons from the OCR output in
`services/ocr/output` and `services/ocr/output_am` (`.txt` files, with `.json`
as a fallback) and creates the admin account from `SEED_ADMIN_EMAIL` and
`SEED_ADMIN_PASSWORD`, plus the learner account from `SEED_USER_EMAIL` and
`SEED_USER_PASSWORD`. The OCR folders are not in the Docker image; run it from a
machine that has them, with `DATABASE_URL` set to the production database. Do
not run it again unless you want to reset those passwords and reload content.

After the first sign-in, remove `SEED_ADMIN_PASSWORD` from the Dokploy
environment and redeploy.

---

## 8. Check the deployment

```bash
curl -fsS https://tikuret.com/api/v1/openapi.json | head
curl -fsS https://tikuret.com/ | grep -i "<title"
curl -fsS -o /dev/null -w "%{http_code}\n" https://tikuret.com/admin
curl -sI https://www.tikuret.com | grep -i location
```

Then in a browser:

1. Open `https://tikuret.com/` and create a learner account.
2. Confirm the verification email arrives.
3. Open `https://tikuret.com/admin` and sign in with the admin email.
4. Sign out, sign in at `/` with the same admin email. The app sends you to
   `/admin`.

---

## 9. Backups

The database lives in the Docker volume `postgres_data` of the Compose project.

- Enable a Dokploy backup for that volume, or run a daily `pg_dump` to outside
  storage.
- Test a restore before you rely on it.

---

## 10. Mobile app

The Android app uses the same API. `eas.json` already sets
`EXPO_PUBLIC_API_URL=https://tikuret.com` for the production profile.

```bash
cd apps/mobile
npx eas-cli login
npx eas-cli build --platform android --profile production
```

Increase `expo.android.versionCode` in `apps/mobile/app.json` before each new
Google Play upload.

---

## Updates

Push to the connected branch, or click **Deploy** in Dokploy, to release a new
web build. Build the Android app from the same commit.

## Problems

- **502 from Traefik:** check that the domain uses service `web` and port `80`,
  then redeploy.
- **Certificate error:** confirm that both DNS records point to this server and
  that port 80 is open.
- **API fails on start:** `JWT_SECRET` and `JWT_REFRESH_SECRET` must be set and
  different, and `POSTGRES_PASSWORD` must match the database.
- **No email:** check `RESEND_API_KEY` and that `tikuret.com` is verified.
