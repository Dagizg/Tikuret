# Tikuret (ትኩረት)

Tikuret is a modular monorepo for an Ethiopian attention and self-regulation
learning platform: bilingual lessons, focus tools, habits, knowledge checks, and
an optional educational self-reflection.

> Tikuret is an educational companion. It does not diagnose ADHD or any other
> condition, and it does not replace care from a qualified professional.

## Workspace

- `apps/mobile` — Expo / React Native learner app
- `apps/admin` — Next.js CMS
- `apps/api` — Hono / Prisma API
- `packages/contracts` — shared Zod schemas and types
- `packages/api-client` — typed API client
- `packages/design-tokens` — brand and design values

## Features

### Learner app

- Amharic-first learning with English translations and explicit fallback notices.
- Module and lesson browsing, lesson completion, and bookmarks.
- Knowledge checks with single-choice, multiple-choice, true/false, and
  self-check questions, immediate or delayed feedback, and explanations.
- Optional attention self-reflection with explicit consent, guardian
  verification for learners under 18, descriptive results, and module suggestions.
- Focus timer, distractions log, daily reflections, and small daily habits.
- Notification preferences with quiet hours and local daily reminders.
- Offline cache, an offline outbox for progress, reflections, focus sessions,
  habit check-ins, and quiz attempts, plus automatic sync on reconnect.
- Password recovery and email verification.

### CMS

- Dashboard, courses, topics, modules, lessons, quizzes, and assessment versions.
- Bilingual topic categories with ordering and module assignments.
- Learning paths built from ordered modules.
- Analytics: aggregate activity, 14-day chart, translation coverage, and audit trail.
- Translation editor, media library, content revisions, editors, roles, and permissions.

### API

- JWT auth with hashed, rotating refresh tokens.
- Single-use hashed codes for password reset, email verification, and guardian consent.
- Versioned quizzes and assessments with real scoring.
- Descriptive assessment bands (`fewer`, `some`, `more`) instead of diagnoses.
- Idempotent offline sync.
- Aggregate analytics and audit logging.
- OpenAPI 3.1 document at `GET /api/v1/openapi.json`.

## Local setup

Copy `apps/api/.env.example` to `apps/api/.env`, then start PostgreSQL and Redis.

```bash
pnpm install
docker compose up -d postgres redis
pnpm --filter @tikuret/api prisma:generate
pnpm --filter @tikuret/api prisma:migrate
pnpm --filter @tikuret/api prisma:seed
pnpm dev
```

The default local database used in this workspace is
`postgresql://tikuret:tikuret@localhost:5433/tikuret`. Adjust `DATABASE_URL` to
match your PostgreSQL service.

### CMS administrator

The CMS requires an account with the `ADMIN` role. Set `SEED_ADMIN_EMAIL` and
`SEED_ADMIN_PASSWORD` in your local `apps/api/.env` file before seeding.

```bash
pnpm --filter @tikuret/api prisma:seed
```

Sign in to the CMS at `http://localhost:3000/admin`. The CMS calls the API at
`http://localhost:4000` by default; set `NEXT_PUBLIC_API_URL` for a different
API origin and include the CMS origin in the API's `CORS_ORIGIN`.

For production deployment on `https://tikuret.com`, see
`docs/deployment-dokploy.md` (Dokploy) or `docs/deployment.md` (own server).

### Mobile API connection

The Android emulator reaches the computer running the API through `10.0.2.2`,
not `localhost`. The mobile app uses that address by default on Android. For a
physical phone, copy `apps/mobile/.env.example` to `apps/mobile/.env` and set
`EXPO_PUBLIC_API_URL` to your computer's LAN IP, for example
`http://192.168.1.20:4000`. Keep the phone and computer on the same network,
allow port `4000` through the computer firewall, and restart Expo after changing
the URL.

### Development email codes

Outside production, password reset, email verification, and guardian consent
responses include a `devToken` so the flows can be tested without a mail
provider. Production never returns these values.

## Scripts

```bash
pnpm typecheck        # all packages
pnpm test             # API and mobile unit tests
pnpm build            # turbo build
pnpm --filter @tikuret/api prisma:deploy
pnpm --filter @tikuret/api prisma:seed
```

## Documentation

- `docs/architecture.md` — application boundaries, request flow, offline sync.
- `docs/mobile-flow.md` — mobile navigation, consent, and offline behavior.
- `docs/cms-guide.md` — CMS roles, editorial workflow, and publishing rules.
- `docs/api-reference.md` — routes, auth, errors, assessment and sync contracts.
- `docs/database-schema.md` — Prisma models and migrations.
- `docs/erd.md` — Mermaid entity relationship overview.
- `docs/deployment.md` — environment, release steps, production checklist.
- `docs/deployment-dokploy.md` — deploy the web stack on Dokploy at `tikuret.com`.

## Content note

Curriculum titles and structure come from `lesons.md` through the seed parser.
Module content is not hardcoded in the mobile app. The seeded self-reflection is
a custom educational questionnaire, not a validated diagnostic instrument.
