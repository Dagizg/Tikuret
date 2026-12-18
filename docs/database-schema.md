# Database schema

Prisma is the only application data schema. The generated client is written to
`apps/api/src/generated/prisma` and migrations live in
`apps/api/prisma/migrations`.

## Identity and access

| Model | Purpose |
| --- | --- |
| `User` | Account, email verification, status, soft deletion. |
| `UserProfile` | Display name, language, timezone, date of birth, learning preferences. |
| `Session` | Hashed refresh tokens, expiry, revocation. |
| `AuthToken` | Single-use hashed codes for password reset, email verification, guardian consent. |
| `Role`, `Permission`, `RolePermission`, `UserRole` | RBAC used by the CMS. |
| `AuditLog` | Actor, action, resource, timestamp for editorial and consent events. |

## Consent and assessment

| Model | Purpose |
| --- | --- |
| `ConsentRecord` | Consent type, document version, granted/withdrawn timestamps, metadata (for example guardian email and verification state). |
| `AssessmentDefinition` | Versioned reflection definition, status, scoring configuration. |
| `AssessmentSection` | Ordered section with an optional stable `key` and translated title/description. |
| `AssessmentSectionTranslation` | Localized section title and description. |
| `AssessmentQuestion` | Question key, type, order, required flag, scoring weight. |
| `AssessmentQuestionTranslation` | Localized question text and help text. |
| `AssessmentOption` | Option key, order, numeric score for frequency/custom scales. |
| `AssessmentOptionTranslation` | Localized option label. |
| `AssessmentAttempt` | Learner attempt, status, start/completion timestamps. |
| `AssessmentResponse` | Per-question option, score, and skip state. |
| `AssessmentResult` | Persisted descriptive dimension scores, context, and recommendation summary. |
| `FunctionalImpact` | Learner-reported daily impact per domain. |
| `UserStrength` | Strengths surfaced from the learner's reflection. |

Sensitive assessment data is private to the learner and is never rendered in the
CMS. The schema stores descriptive scores and bands, not diagnoses.

## Learning content

| Model | Purpose |
| --- | --- |
| `Course`, `CourseTranslation` | Course structure and localized text. |
| `Topic`, `TopicTranslation` | Bilingual topic categories with slug, order, `ContentStatus` (default `PUBLISHED`), and module links. |
| `ModuleTopic` | Many-to-many assignment between modules and topic categories. |
| `LearningModule`, `ModuleTranslation` | Modules, objectives, localized text, and the ordered `cardFlow` JSON sequence. |
| `Lesson`, `LessonTranslation` | Lesson content blocks, key takeaways, localized text. |
| `LearningPath`, `LearningPathModule` | Curated ordered journeys through existing modules. |
| `ContentRevision` | Submit-review/approve/publish workflow and revision history. |
| `MediaAsset` | Registered media metadata. |
| `Quiz`, `QuizQuestion`, `QuizOption` | Versioned knowledge checks. |
| `QuizQuestionTranslation`, `QuizOptionTranslation` | Localized prompts, labels, explanations. |
| `QuizAttempt`, `QuizAnswer` | Attempt state, randomized order, per-answer correctness and points. |

`Quiz.configuration` stores feedback mode, explanation visibility, and
randomization flags. `QuizAttempt.questionOrder` preserves the order shown to
the learner so resumes are consistent.

### Module card flow

`LearningModule.cardFlow` is a JSONB array (default `[]`) containing the ordered
learner card sequence. Each card has:

- `id` — unique UUID for the card within the module flow.
- `type` — one of `LESSON`, `REFLECTION`, `BRAIN_HACK`, or `QUIZ`.
- `order` — 1-based position assigned by the API when saved.
- `title` and `description` — base learner text (Amharic is stored as the base).
- `translations` — optional array of `{ locale: "am" | "en", title, description }`
  entries. The card flow builder saves both locales; legacy cards with only base
  text remain readable and fall back to Amharic.
- `lessonId` — required for `LESSON` cards and must reference a lesson in the
  same module.
- `quizId` — required for `QUIZ` cards and must reference a quiz in the module.

`REFLECTION` and `BRAIN_HACK` cards require learner-facing prompt/strategy text;
`LESSON` cards link to lessons and `QUIZ` cards link to knowledge checks. The
learner module endpoint resolves translations and omits cards that reference
missing or unpublished lessons/quizzes. The seed creates a default reviewed
flow for each module from the curriculum's lesson, reflection, exercise, and
knowledge-check blocks when a module has no flow yet.

## Progress and practice

| Model | Purpose |
| --- | --- |
| `UserEnrollment` | Course enrollment. |
| `LessonProgress`, `ModuleProgress` | Lesson-card stage completion, lesson status, and position. |
| `Bookmark` | Saved lessons. |
| `FocusSession`, `FocusDistraction` | Focus timer, pauses, elapsed seconds, distractions. |
| `DailyReflection` | Mood and private daily reflection fields. |
| `Habit`, `HabitEntry` | Habit definitions, weekday frequency, check-ins. |
| `UserActivity` | Activity events used for progress and analytics. |
| `Recommendation` | Generated module suggestions and reasons. |
| `SyncOperation` | Idempotent offline operations with status and payload. |

## Notifications

| Model | Purpose |
| --- | --- |
| `NotificationPreference` | Per-category enabled flag, preferred time, quiet hours. |
| `DeviceToken` | Expo push token per platform, active flag. |
| `Notification` | In-app message, read state. |

## Migrations

Current migrations:

- `20261214110643_init`
- `20261214150000_learner_activity`
- `20261214151000_content_revisions`
- `20261215120000_cms_media_library`
- `20261215130000_assessment_notifications_learning_paths`
- `20261215140000_quiz_attempt_question_order`
- `20261215150000_assessment_section_translations`
- `20261215160000_sequential_lesson_stages`
- `20261217100000_module_card_flow`
- `20261218092049_add_topics`

Commands:

```bash
pnpm --filter @tikuret/api prisma:generate
pnpm --filter @tikuret/api prisma:migrate
pnpm --filter @tikuret/api prisma:deploy
pnpm --filter @tikuret/api prisma:seed
```

The seed is idempotent for curriculum content, the published reflection
assessment, sample quizzes, and the admin account. It does not overwrite learner
data.
