# Architecture

Tikuret is a pnpm/Turborepo modular monolith with three deployable applications
and three shared packages.

## Applications

- `apps/mobile` — Expo Router / React Native learner app. It owns presentation,
  local SQLite caching, the offline outbox, and OS notification scheduling.
- `apps/admin` — Next.js App Router CMS. It calls the Hono API for all business
  operations and never talks to PostgreSQL directly.
- `apps/api` — Hono REST API with Prisma/PostgreSQL. It is the single source of
  business logic for both clients.

## Shared packages

- `packages/contracts` — Zod schemas and inferred types shared by clients and API.
- `packages/api-client` — typed fetch client for the versioned REST API.
- `packages/design-tokens` — brand palette and typography values (Forest Green,
  parchment, antique gold, terracotta).

## API composition

`apps/api/src/app.ts` mounts the core routes and delegates to focused modules:

| Module | Responsibility |
| --- | --- |
| `modules/assessments` | reflection payloads, consent/guardian checks, scoring, descriptive results |
| `modules/quizzes` | answer grading, pass calculation, feedback and randomization configuration |
| `modules/auth` | hashed auth tokens, password recovery, email verification, guardian consent |
| `modules/notifications` | preference merge, quiet hours, device tokens, in-app messages |
| `modules/learning-paths` | curated ordered module journeys and CMS CRUD |
| `modules/analytics` | aggregate totals, translation completeness, 14-day activity, audit |
| `middleware/auth` | bearer authentication and permission checks |
| `middleware/rate-limit` | in-process fixed-window limiter for sensitive endpoints |
| `shared/translations` | locale normalization and translation fallback |
| `openapi.ts` | generated OpenAPI 3.1 document |

## Request flow

1. The client sends a bearer access token.
2. `requireUser` verifies the HS256 JWT; `requirePermission` additionally loads
   the user's roles and permission keys.
3. Route handlers validate input with Zod, apply domain rules, and write through
   Prisma.
4. Mutating CMS actions also write an `AuditLog` row in the same transaction
   where consistency matters.
5. Responses use stable error codes and locale-aware content.

## Content and localization

Curriculum structure comes from the OCR lesson files in `services/ocr/output`
and `services/ocr/output_am` through the seed. Module
titles are never hardcoded in the mobile app. Each translatable entity has a
`*Translation` table keyed by `locale`. `translationFor` returns the best match,
the resolved content locale, and a `translationFallback` flag so clients can
display a clear notice instead of silently mixing languages.

## Quizzes

A quiz is versioned per lesson. `configuration` controls:

- `feedback`: `immediate` or `after_submission`
- `showExplanations`: whether explanations are returned
- `randomizeQuestions`: stored per attempt as `questionOrder`
- `randomizeOptions`: reserved for client or server option ordering

The learner payload omits `isCorrect` until submission. Grading supports
self-check, single-choice, multiple-choice, and true/false questions. Points are
weighted per question, and the percentage is computed from awarded points over
possible points.

## Reflection assessments

Assessments are versioned definitions with ordered sections and localized
questions/options. Scoring configuration lists dimensions, their section keys,
and maximum scores. The seeded dimensions are attention (36), activity/impulse
(36), and emotional regulation (24).

The flow is:

1. Learner records `sensitive_assessment` consent.
2. If the profile indicates the learner is under 18, `guardian_assessment`
   consent is required. The API emails a code to the guardian; the learner or
   guardian confirms it with `POST /api/v1/auth/guardian-consent`.
3. An attempt is created. Responses are saved incrementally.
4. Completion requires every required question. Optional context questions may
   be skipped.
5. Results are descriptive: banded dimension summaries, functional impact,
   context, strengths, and module suggestions.

Results deliberately avoid diagnosis, subtype, and severity labels. A fixed
disclaimer is included in every result payload.

## Offline and sync

The mobile app uses Expo SQLite for two purposes:

- `api_cache` stores GET responses keyed by path so previously viewed content is
  readable offline.
- `sync_outbox` stores mutations with an operation id, entity type, payload,
  attempt count, and last error.

On app start and when the app returns to the foreground, the client calls
`syncOfflineChanges`. The API applies each operation idempotently inside a
transaction and returns `processed`, `already_processed`, or `rejected` with a
reason. Lesson progress, reflections, completed focus sessions, habit check-ins,
and quiz attempts are supported.

## Notifications

Preferences are stored per learner and category. The API merges saved
preferences with defaults and localizes labels. The mobile app schedules local
daily reminders with Expo Notifications, cancels stale Tikuret reminders before
rescheduling, asks for OS permission, and skips reminders inside configured
quiet hours. Device tokens can be registered for future server push delivery.

## Security and privacy

- Passwords are hashed with bcrypt (cost 12).
- Access JWTs are short-lived; refresh tokens are hashed and revocable.
- Sensitive assessment data is never exposed to the CMS.
- Analytics expose aggregates and audit metadata, not learner reflections.
- Rate limiting protects registration, login, and recovery endpoints. It is
  in-process today and should move to Redis before multi-instance deployment.
- Production must supply secrets through the environment; development-only
  tokens are never returned when `NODE_ENV=production`.
