# Deployment guide — tikuret.com

If your server uses Dokploy, follow `docs/deployment-dokploy.md` instead.

This guide deploys all three parts of Tikuret from this monorepo to one
domain:

- `https://tikuret.com/` — learner web app (Expo web export of `apps/mobile`)
- `https://tikuret.com/admin` — CMS (`apps/admin`)
- `https://tikuret.com/api/` — API (`apps/api`)

The Android app uses the same API origin:
`EXPO_PUBLIC_API_URL=https://tikuret.com`. The code adds `/api/v1` to
that value, so do not add `/api` to the variable.

When a learner signs in at `/` with an account that has CMS permission, the
web app redirects that user to `/admin`. The CMS also works for other staff
roles that have `content.view`.

The same commit builds the web stack and the Android app. A web deploy and a
new Android build therefore always use the same code and the same API.

---

## 1. Prerequisites

You need:

- A server with Docker and Docker Compose (for the web stack).
- Access to the DNS records of `tikuret.com` (Cloudflare or your registrar).
- A Resend account (`https://resend.com`) with `tikuret.com` verified.
- Android Studio with the Android SDK (for the `.aab` file).
- Node.js 22 and pnpm 12.29 for local builds.

The `tikuret.com` DNS record must point to the new server (or to the new
stack) before step 6. Point the apex record `tikuret.com` and the `www`
record at the same server.

---

## 2. Set up Resend email

The API sends verification codes, password reset codes, and guardian consent
codes through Resend.

1. Sign in to `https://resend.com`.
2. Open **Domains** and add `tikuret.com`.
3. Copy the DNS records that Resend gives you (SPF, DKIM, and DMARC) into your
   DNS provider. Wait until Resend shows the domain as **Verified**.
4. Open **API Keys**, create a key with send access, and copy it. It starts
   with `re_`.
5. Set `RESEND_API_KEY` and `EMAIL_FROM` in `.env.production` (next step).
   Use a sender on the verified domain, for example
   `Tikuret <noreply@tikuret.com>`.

The API uses `https://api.resend.com/emails` directly. No extra package is
needed. If `RESEND_API_KEY` is missing in production, the API logs an error and
does not send email.

---

## 3. Create the production environment file

On the server (or on your build machine):

```bash
cp .env.production.example .env.production
openssl rand -hex 32   # use for JWT_SECRET
openssl rand -hex 32   # use a different value for JWT_REFRESH_SECRET
```

Edit `.env.production` and set:

```bash
POSTGRES_PASSWORD=<strong database password>
JWT_SECRET=<first random value>
JWT_REFRESH_SECRET=<second, different random value>
RESEND_API_KEY=re_<your key>
EMAIL_FROM=Tikuret <noreply@tikuret.com>
SEED_ADMIN_EMAIL=<your admin email>
SEED_ADMIN_PASSWORD=<strong admin password>
SEED_USER_EMAIL=user@tikuret.com
SEED_USER_PASSWORD=user123
WEB_PORT=80
```

Keep `.env.production` out of Git. It is already ignored.

`SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` are only used by the seed command.
Do not reuse the local `admin@tikuret.com` / `admin123` values in production.

---

## 4. Point the subdomain to the server

In Cloudflare (or your DNS provider), change the record for
`tikuret.com`:

- **A record** to the IPv4 address of the new server,
- or **CNAME** to the host name of the new server.

If you use Cloudflare proxy, keep the record proxied. Then choose one TLS
option:

- **Recommended:** create a Cloudflare Origin Certificate for
  `tikuret.com` and add TLS to the Nginx config (port 443), then set
  Cloudflare SSL/TLS mode to **Full (strict)**.
- **Quick test only:** set Cloudflare SSL/TLS mode to **Flexible**. This sends
  HTTP between Cloudflare and the server. Do not keep this for production.
- **No open ports:** use a Cloudflare Tunnel that forwards
  `tikuret.com` to `http://web:80` on the Docker network.

If the server already uses port 80 for another site, set `WEB_PORT=8080` and
add a reverse proxy rule for `tikuret.com` to `http://127.0.0.1:8080`.
Keep the existing TLS termination for that site.

The Nginx config in `deploy/nginx.conf` routes:

| Path | Target |
| --- | --- |
| `/api/` | API on port 4000 |
| `/admin` | CMS on port 3000 |
| `/` | Expo web export (`apps/mobile/dist`) |

The same web container also serves `https://app.tikuret.com`. Add an `A`
record for `app.tikuret.com` pointing at this server, and proxy or route it to
port 80.

The `/` route adds `Cross-Origin-Opener-Policy` and
`Cross-Origin-Embedder-Policy` headers. The browser needs these headers for
the SQLite WASM offline store.

---

## 5. Build and start the web stack

From the repository root on the server:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

This command builds three images from the current commit:

- `api` — Hono API; runs `prisma migrate deploy` before it starts.
- `admin` — Next.js CMS, built with base path `/admin` and API origin
  `https://tikuret.com`.
- `web` — Expo web export, served by Nginx together with the `/api` and
  `/admin` proxies.

Check the containers:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml ps
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f api
```

---

## 6. Seed the database and create the admin account

Run the seed once on a new database:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec tikuret-api \
  pnpm --filter @tikuret/api prisma:seed
```

The seed loads the modules and lessons from the OCR output in
`services/ocr/output` and `services/ocr/output_am` (`.txt` files, with `.json`
as a fallback), creates roles and permissions, and creates the admin account from `SEED_ADMIN_EMAIL` and
`SEED_ADMIN_PASSWORD`, plus the learner account from `SEED_USER_EMAIL` and
`SEED_USER_PASSWORD`.

Do not run the seed again unless you intend to reset the admin password and
reload content.

After the first sign-in, remove `SEED_ADMIN_PASSWORD` from `.env.production`
(or keep the file private). Rotate the admin password from the CMS if needed.

---

## 7. Verify the deployment

Run these checks from any machine:

```bash
# API and OpenAPI document
curl -fsS https://tikuret.com/api/v1/openapi.json | head

# Web app HTML
curl -fsS https://tikuret.com/ | grep -i "<title"

# CMS page
curl -fsS -o /dev/null -w "%{http_code}\n" https://tikuret.com/admin
```

Then check in a browser:

1. Open `https://tikuret.com/` and create a learner account.
2. Check the verification email arrives from Resend.
3. Open `https://tikuret.com/admin` and sign in with the admin email.
4. Sign out. Open `/`, sign in with the same admin email. The app must send
   you to `/admin`.
5. Use **Forgot your password** on the learner app and confirm the email
   arrives.

---

## 8. Build the Android `.aab` (guide)

The `.aab` is a signed Android App Bundle for Google Play. Build it from the
same commit as the web deploy. `apps/mobile/app.json` already sets the package
to `com.tikuret.app` and `versionCode` to `1`. Increase `versionCode` for every
new Play Store upload.

### 8.1 Set the production API URL

Edit `apps/mobile/.env`:

```bash
EXPO_PUBLIC_API_URL=https://tikuret.com
```

The code appends `/api/v1`. Do not write `/api` in this value.

### 8.2 Install dependencies and generate the Android project

```bash
pnpm install
cd apps/mobile
npx expo prebuild --platform android --clean
```

This creates `apps/mobile/android`.

### 8.3 Create a release keystore

Keep the keystore file and passwords safe. You need them for every future
update. Do not commit the keystore.

```bash
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore tikuret-release.keystore \
  -alias tikuret \
  -keyalg RSA -keysize 2048 -validity 10000
```

### 8.4 Build the signed `.aab` in Android Studio

1. Open Android Studio and choose **Open**. Select
   `apps/mobile/android`.
2. Wait for Gradle sync to finish.
3. Open **Build > Generate Signed App Bundle / APK**.
4. Choose **Android App Bundle** and click **Next**.
5. Select the release build variant.
6. Choose the keystore path, alias, and passwords from step 8.3.
7. Click **Create**. The file is written to:
   `apps/mobile/android/app/release/app-release.aab`.

Upload that `.aab` to Google Play Console.

### 8.5 Alternative: EAS cloud build

`eas.json` already has a production profile with
`EXPO_PUBLIC_API_URL=https://tikuret.com` and
`android.buildType=app-bundle`.

```bash
cd apps/mobile
npx eas-cli login
npx eas-cli build --platform android --profile production
```

EAS returns a download link for the `.aab`. Use this if you prefer not to build
locally.

---

## 9. Deploy web and mobile together

Both targets use the same commit. To release a change:

```bash
# 1. Pull the same commit on the server and rebuild API + CMS + learner web
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build

# 2. On the build machine, build a new Android bundle from the same commit
pnpm install
cd apps/mobile
npx expo prebuild --platform android --clean
# Then repeat step 8.4, or run the EAS build from step 8.5
```

For each Play Store release, increase `expo.android.versionCode` in
`apps/mobile/app.json` (and usually `expo.version`).

The web app and the mobile app call the same API and the same database, so
learners see the same content on both.

---

## 10. Production checklist

- Verify `tikuret.com` in Resend and send a test email.
- Set strong, different `JWT_SECRET` and `JWT_REFRESH_SECRET` values.
- Use a strong `POSTGRES_PASSWORD` and do not expose PostgreSQL to the internet.
- Keep `NODE_ENV=production` so development email codes are never returned.
- Set `CORS_ORIGIN=https://tikuret.com` (already set in the compose
  file).
- Enable HTTPS at Cloudflare or at your reverse proxy.
- Back up the `postgres_data` volume and test restore.
- Monitor `/health` and API error logs.
- Rotate the seed admin password after first sign-in.
- Keep the Android keystore and its passwords offline and backed up.
- Increase `versionCode` before every Play Store upload.

---

## Rollback

1. Deploy the previous commit with the same Docker Compose command.
2. Prisma migrations are forward-only. Restore the database from the latest
   verified backup if a migration must be undone.
3. Rotate `JWT_SECRET` to revoke active sessions.
4. For Google Play, upload a new `.aab` with a higher `versionCode` that
   contains the previous app code.
