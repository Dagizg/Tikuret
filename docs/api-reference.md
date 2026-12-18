# API Reference

Base URL: `http://localhost:4000`. All versioned routes live under `/api/v1/`.
The generated OpenAPI 3.1 document is served from `GET /api/v1/openapi.json` and
describes every route, its authentication requirement, and the shared request
schemas.

## Pagination, request IDs, and logs

List endpoints accept `limit` and `offset` query parameters. Defaults are 50
for learner lists and 100 for CMS lists. The maximum is 100 for learner lists
and 200 for CMS lists. Invalid values return `400 VALIDATION_ERROR`.
Responses stay as JSON arrays, so existing clients work without changes.

Every response includes an `X-Request-Id` header. A client may send its own
`X-Request-Id` header; the API accepts values with letters, numbers, `.`, `_`,
and `-` up to 128 characters. The API writes one JSON log line per request with
the request ID, method, path, status, and duration. Server errors also return
the `requestId` in the JSON body. Set `LOG_LEVEL` to `debug`, `info`, `warn`,
or `error` to control log output.

## Health

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/health` | none | Returns `{ status, database }`; `503` when PostgreSQL is unreachable. |

## Authentication

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/register` | none | Validates `registerSchema`, creates a session, sends an email verification code. |
| POST | `/api/v1/auth/login` | none | Returns access and refresh tokens plus the user profile. |
| POST | `/api/v1/auth/refresh` | none | Rotates the refresh token and revokes the old session. |
| POST | `/api/v1/auth/logout` | bearer | Revokes the current session. |
| POST | `/api/v1/auth/forgot-password` | none | Rate limited. Always returns `{ status: "sent" }` to avoid account enumeration. |
| POST | `/api/v1/auth/reset-password` | none | Requires a valid reset code and a password of at least 10 characters. Revokes all sessions. |
| POST | `/api/v1/auth/verify-email` | none | Consumes an email verification code. |
| POST | `/api/v1/auth/resend-verification` | bearer | Issues a new verification code for the signed-in learner. |
| POST | `/api/v1/auth/guardian-consent` | none | Consumes a guardian consent code and marks guardian consent granted. |

Access tokens are HS256 JWTs valid for 15 minutes. Refresh tokens are valid for
30 days, hashed in the `Session` table, and rotated on every refresh. In
development, email codes are returned as `devToken` / `verificationDevToken` /
`guardianDevToken`; production responses omit them and rely on the
transactional email adapter.

## Learner

| Method | Path | Notes |
| --- | --- | --- |
| GET / PATCH / DELETE | `/api/v1/users/me` | Profile, preferences, `dateOfBirth`, `learningPreferences`; DELETE deactivates the account. |
| GET | `/api/v1/users/me/export` | Returns the authenticated learner's profile, goals, progress, attempts, reflections, habits, focus sessions, and consent records as JSON. |
| GET | `/api/v1/users/me/goals` | Selected goals. |
| GET | `/api/v1/users/me/assessment-attempts` | The learner's own reflection attempts. |
| GET | `/api/v1/goals` | Available goal catalogue. |
| GET | `/api/v1/onboarding` | Onboarding state and step progress. |
| POST | `/api/v1/onboarding/complete-step` | Records a completed onboarding step. |
| POST | `/api/v1/onboarding/complete` | Stores goals and generates recommendations. |
| GET / POST | `/api/v1/consents` | Consent history and recording. |
| POST | `/api/v1/consents/{consentType}/withdraw` | Records a consent withdrawal and audit event. |
| GET | `/api/v1/home` | Greeting, continue-lesson, completion counts, recommendations. |
| GET | `/api/v1/progress` | Lessons, modules, quiz and focus summaries. |
| GET | `/api/v1/progress/lessons/{id}` | Per-lesson progress. |
| POST | `/api/v1/progress/lessons/{id}/complete` | Marks a lesson complete and recalculates module progress. |
| GET | `/api/v1/recommendations` | Active module recommendations. |

## Content

Published content is readable without authentication and supports `?locale=am|en`.
Missing translations fall back to Amharic and the response includes
`contentLocale` and `translationFallback`.

- `GET /api/v1/courses`, `GET /api/v1/courses/{id}`
- `GET /api/v1/topics` — published topic categories with their published modules
- `GET /api/v1/modules`, `GET /api/v1/modules/{id}`
- `GET /api/v1/lessons/{id}`, `GET /api/v1/lessons/{id}/content`
- `POST /api/v1/lessons/{id}/bookmark`
- `GET /api/v1/learning-paths`

`GET /api/v1/modules/{id}` includes a localized, ordered `cardFlow` array of
cards with `type` (`LESSON`, `REFLECTION`, `BRAIN_HACK`, `QUIZ`), `title`,
`description`, `order`, `contentLocale`, `translationFallback`, and optional
`lessonId`/`quizId` references. Cards pointing at missing or unpublished lessons
or quizzes are filtered out. An empty array means the client falls back to the
legacy lesson-stage list.

## Quizzes and knowledge checks

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/v1/lessons/{id}/quiz` | Learner payload hides `isCorrect` and explanations are only exposed after submission when configured. |
| POST | `/api/v1/quizzes/{id}/attempts` | Enforces `maxAttempts` and stores a randomized `questionOrder` when enabled. |
| GET | `/api/v1/quiz-attempts/{id}` | Resume an attempt with the same question order. |
| POST | `/api/v1/quiz-attempts/{id}/answers` | Validates answers and, for `feedback: "immediate"`, returns correctness and explanations. |
| POST | `/api/v1/quiz-attempts/{id}/submit` | Grades every question, stores per-answer points, calculates percentage and pass status. |
| GET | `/api/v1/quiz-attempts/{id}/results` | Returns the graded result with explanations when enabled. |

Supported question types: `SELF_CHECK`, `SINGLE_CHOICE`, `MULTIPLE_CHOICE`, and
`TRUE_FALSE`. Multiple-choice questions award points only when every correct
option, and no incorrect option, is selected.

## Reflection assessments

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/v1/assessments` | Published assessments with question counts. |
| GET | `/api/v1/assessments/{id}` | Sections, localized questions, and options (without score weights). |
| POST | `/api/v1/assessments/{id}/attempts` | Requires `sensitive_assessment` consent; learners under 18 also require verified `guardian_assessment` consent (`403` with `GUARDIAN_CONSENT_REQUIRED`). |
| GET | `/api/v1/assessment-attempts/{id}` | In-progress attempt. |
| POST | `/api/v1/assessment-attempts/{id}/responses` | Incremental responses; required sections must be answered before completion. |
| GET | `/api/v1/assessment-attempts/{id}/results` | Descriptive results. |

Assessment results report dimension scores, descriptive bands (`fewer`, `some`,
`more`), functional impact, context answers, strengths, and module suggestions.
They never assign a diagnosis, ADHD subtype, or severity label. The response
includes a fixed disclaimer and guidance that directs learners to a qualified
professional for diagnosis.

The seeded assessment has 24 scored questions (9 attention, 9 activity/impulse,
6 emotional regulation) plus 6 functional-impact and 4 optional context items.
Configured maxima are 36, 36, and 24.

## Practice

- `GET /api/v1/focus-sessions`, `POST /api/v1/focus-sessions`
- `PATCH /api/v1/focus-sessions/{id}` for pause, resume, and completion
- `POST /api/v1/focus-sessions/{id}/distractions`
- `GET /api/v1/reflections`, `POST /api/v1/reflections`, `DELETE /api/v1/reflections/{id}`
- `GET /api/v1/habits`, `POST /api/v1/habits`
- `PATCH /api/v1/habits/{id}`, `DELETE /api/v1/habits/{id}`
- `POST /api/v1/habits/{id}/entries`, `DELETE /api/v1/habits/{id}/entries/{entryId}`

## Notifications

- `GET /api/v1/notification-preferences?locale=am|en`
- `PUT /api/v1/notification-preferences`
- `POST /api/v1/device-tokens`, `DELETE /api/v1/device-tokens/{id}`
- `GET /api/v1/notifications`, `POST /api/v1/notifications/{id}/read`

Categories: `daily_learning`, `focus_reminders`, `habit_reminders`,
`new_content`, `course_completion`, `weekly_review`. Default quiet hours are
21:00–07:00. The mobile client schedules local daily reminders with Expo
Notifications and skips any reminder that falls inside quiet hours.

## Offline sync

`POST /api/v1/sync` accepts up to 50 operations and is idempotent by
`operationId`:

```json
{
  "operations": [
    {
      "operationId": "0b6f5f9e-8d9c-4f4e-9f36-0e3f0a2b1c4d",
      "entityType": "lesson_progress",
      "entityId": "lesson-uuid",
      "operationType": "complete",
      "payload": {},
      "createdAt": "2026-12-15T09:00:00.000Z"
    }
  ]
}
```

Supported entity types and operations:

| Entity | Operation | Payload |
| --- | --- | --- |
| `lesson_progress` | `complete` | `{}` |
| `lesson_progress` | `progress` | `{ lastPosition }` |
| `reflection` | `upsert` | `{ reflectionDate, mood, proudOf, challenges, tomorrowIntention }` |
| `focus_session` | `complete` | `{ plannedDuration, elapsedSeconds, taskDescription, startedAt }` |
| `habit_entry` | `complete` | `{ entryDate, notes? }` |
| `quiz_attempt` | `complete` | `{ quizId, answers: [{ questionId, selectedOptionIds?, selfAssessment? }] }` |

Repeated operations return `already_processed` and are never applied twice.
Rejected operations return a human-readable `reason`; the mobile outbox retains
them with an attempt count so they can be retried or inspected.

## CMS

CMS routes require a bearer token whose role includes the relevant permission
(`content.view`, `content.edit`, `content.publish`, `users.manage`). Requests
without a token receive `401`; valid tokens without the permission receive
`403`.

- Dashboard and analytics: `GET /api/v1/admin/dashboard`, `GET /api/v1/admin/analytics`
- Courses, modules, lessons: list, create, update, and settings/publish routes
- Courses: `PATCH /api/v1/admin/courses/{id}` creates a course translation
  revision and writes an audit entry; `PATCH /api/v1/admin/courses/{id}/settings`
  updates order and archive status.
- Topics: `GET|POST /api/v1/admin/topics`, `PATCH|DELETE /api/v1/admin/topics/{id}`
  with `{ slug, order, translations: [{ locale, title }] }`, and
  `PATCH /api/v1/admin/topics/{id}/settings` with `{ status: "PUBLISHED" | "ARCHIVED" }`.
  Topics require `content.edit`, reject duplicate slugs with `409 SLUG_IN_USE`,
  and deleting a topic unlinks it from modules without removing module content.
  Archived topics are omitted from learner topic, course, and module responses.
- Module card flow: `PUT /api/v1/admin/modules/{id}/card-flow` with
  `{ "cards": [{ id, type, title, description, translations, lessonId?, quizId? }] }`.
  The endpoint requires `content.edit`, validates unique ids, localized titles,
  required prompt/strategy text for `REFLECTION`/`BRAIN_HACK`, and that
  `LESSON`/`QUIZ` references belong to the module, then stores the normalized
  sequence and writes an audit log entry.
- Quizzes: `GET|POST /api/v1/admin/quizzes`, `PATCH|DELETE /api/v1/admin/quizzes/{id}`,
  and `POST /api/v1/admin/quizzes/{id}/publish`. Quizzes with learner attempts
  reject edits and deletes with `409 IMMUTABLE_VERSION` / `QUIZ_HAS_ATTEMPTS`.
- Assessments: versioned create/update/publish
- Learning paths: `GET|POST /api/v1/admin/learning-paths`, `PATCH|DELETE /api/v1/admin/learning-paths/{id}`
- Revisions: `GET /api/v1/admin/content/revisions`, `submit-review`, `approve`, `publish`
- Media, editors, roles, and role assignment

Mutating CMS routes write `AuditLog` entries. Publishing is a separate
permission from editing, and learner-used assessment versions are immutable.

## Errors

Errors use a stable shape:

```json
{ "error": "VALIDATION_ERROR", "message": "Human readable message", "details": [] }
```

Common codes: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`,
`INVALID_CREDENTIALS`, `ACCOUNT_DISABLED`, `INVALID_TOKEN`, `RATE_LIMITED`,
`ATTEMPTS_EXHAUSTED`, `ANSWERS_INCOMPLETE`, `RESPONSES_INCOMPLETE`,
`GUARDIAN_CONSENT_REQUIRED`.

Rate limiting is currently in-process (appropriate for a single API instance).
Use a shared Redis-backed limiter before horizontally scaling the API.
