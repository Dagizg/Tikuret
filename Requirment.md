# MASTER DEVELOPMENT PROMPT: TIKURET (ትኩረት)

## 1. ROLE AND PROJECT OBJECTIVE

Act as a senior full-stack software architect, React Native engineer, backend engineer, database architect, UX/UI designer, and product engineer.

Build **Tikuret (ትኩረት)**, a production-oriented, mobile-first ADHD self-development and learning platform designed initially for Ethiopian users.

Tikuret helps people understand attention-related challenges, develop practical life skills, improve focus, manage time, regulate emotions, strengthen relationships, and build sustainable personal-development habits.

The application must provide:

1. A native Android and iOS mobile application.
2. A complete custom content-management dashboard.
3. A secure backend API.
4. A structured relational database.
5. A personalized self-assessment and learning recommendation engine.
6. A CMS-driven educational curriculum.
7. Offline learning and synchronization.
8. Progress tracking, quizzes, exercises, and focus tools.
9. An extensible architecture for future AI-powered learning assistance.
   This is a real application development project, not a static UI prototype.

Implement working functionality, persistent database operations, validation, authorization, API integration, loading states, error handling, and tests.

Do not downgrade dependencies or replace modern libraries with outdated alternatives.

Before implementing, inspect the existing repository, package.json files, uploaded assets, and existing code. Preserve useful working functionality and existing project decisions unless a change is necessary.

---

# 2. TECHNOLOGY STACK

Use a pnpm monorepo managed by Turborepo.

## 2.1 Mobile application

- React Native
- Expo SDK (latest stable compatible version)
- TypeScript
- Expo Router
- NativeWind
- Shadcn-inspired reusable React Native components where appropriate
- React Native Reanimated
- TanStack Query
- Zustand
- React Hook Form
- Zod
- i18next and react-i18next
- Expo SQLite
- Expo SecureStore
- Expo Notifications
- Expo Image
- Expo FileSystem
  Target Android and iOS.

The mobile application must be a native React Native application. Do not use Next.js, WebView wrappers, or a Progressive Web App as a replacement for the mobile client.

## 2.2 Backend

- Hono
- Node.js LTS
- TypeScript
- Prisma ORM
- PostgreSQL
- Zod
- @hono/zod-validator
- Redis
- BullMQ
- OpenAPI
- Pino
- Vitest
  Use a modular monolith architecture.

Hono is the single source of truth for backend business logic, database access, authorization, assessments, personalization, progress, and application operations.

## 2.3 Custom CMS

- Next.js App Router (latest stable)
- TypeScript
- Tailwind CSS v4
- Shadcn UI
- Lucide icons
- TanStack Query where interactive client-side data fetching is needed
- TanStack Table
- React Hook Form
- Zod
- Tiptap rich-text editor
- Recharts
  The CMS must communicate with Hono through authenticated API requests.

Do not introduce Strapi. We are developing our own specialized Tikuret CMS.

Do not create a second independent business-logic backend in Next.js.

## 2.4 Shared packages

Use:

- Shared API contracts
- Shared Zod validation schemas where appropriate
- Shared TypeScript types
- Typed API client
- Shared design tokens
- Shared ESLint configuration
- Shared TypeScript configuration
  Generate a typed API client from the Hono OpenAPI specification.

## 2.5 Infrastructure

- Docker
- Docker Compose
- PostgreSQL
- Redis
- S3-compatible object storage
- Nginx or Caddy
- GitHub Actions
- Expo EAS Build
- Sentry
- Automated database backups

---

# 3. MONOREPO ARCHITECTURE

Create the following structure:

tikuret/

apps/
mobile/
app/
src/
components/
features/
hooks/
services/
store/
theme/
locales/
database/
utils/
assets/
app.json
package.json

```
admin/
  src/
    app/
    components/
    features/
      dashboard/
      courses/
      modules/
      lessons/
      quizzes/
      assessments/
      learning-paths/
      translations/
      media/
      users/
      roles/
      analytics/
      settings/
    hooks/
    services/
    lib/
  package.json

api/
  src/
    config/
    db/
    middleware/
    modules/
      auth/
      users/
      onboarding/
      assessments/
      goals/
      personalization/
      courses/
      modules/
      lessons/
      quizzes/
      progress/
      focus/
      reflections/
      habits/
      notifications/
      synchronization/
      administration/
    integrations/
      storage/
      notifications/
      cms/
    shared/
    app.ts
    index.ts
  prisma/
    schema.prisma
    migrations/
    seed.ts
  package.json
```

packages/
contracts/
validation/
api-client/
design-tokens/
typescript-config/
eslint-config/

infrastructure/
docker/
nginx/
scripts/
monitoring/

docs/
architecture.md
database-schema.md
api-reference.md
mobile-flow.md
cms-guide.md
deployment.md

docker-compose.yml
pnpm-workspace.yaml
turbo.json
package.json
README.md

Each application must have an independent build, environment configuration, and deployment process.

---

# 4. BRAND IDENTITY AND DESIGN SYSTEM

The brand name is:

Tikuret (ትኩረት)

Meaning: Focus / Attention.

Use the original logo supplied by the project owner as the official brand asset.

Do not redesign, reinterpret, recolour, distort, or replace the supplied logo.

The supplied logo is purple. Preserve its original appearance while using Forest Green as the dominant application colour.

## 4.1 Brand palette

Primary Forest Green:
#173D32

Antique Gold:
#D9A441

Parchment:
#F2E7D1

Terracotta:
#9D4638

Ink Black:
#252525

White:
#FFFFFF

Supporting neutral:
#F6F5F0

## 4.2 Design principles

Create a modern, premium, warm, friendly, accessible interface.

Avoid making the app look like a hospital management system or medical diagnostic application.

It should feel like a personal learning and self-development companion.

Use:

- Rounded cards.
- Generous whitespace.
- Clear typography.
- Calm visual hierarchy.
- Soft shadows.
- Subtle animations.
- Accessible colour contrast.
- Consistent spacing.
- Meaningful icons.
- Illustrated learning experiences.
  Use Ethiopian cultural visual inspiration carefully.

Illustrations can be inspired by Ethiopian manuscript and ancient Ethiopian art, including rounded facial forms and expressive eyes.

Keep illustrations original and culturally respectful.

Use the original logo independently from the Forest Green interface palette.

## 4.3 Typography

Support:

- Amharic / Ethiopic Unicode.
- English / Latin.
- Proper Ethiopic line height.
- Readable mobile typography.
- Appropriate font fallback.
  Use a bundled Ethiopic font with appropriate licensing, such as Noto Sans Ethiopic.

---

# 5. PRODUCT USERS AND ROLES

Implement role-based access control.

## Mobile users

1. Learner
2. Guest learner, if enabled
3. Parent or guardian pathway for future age-appropriate experiences

## CMS users

1. Super Administrator
2. Content Administrator
3. Content Editor
4. Amharic Translator
5. English Translator
6. Content Reviewer
7. Published Content Manager
8. Analytics Viewer
   Permissions must be enforced by the Hono API.

Hiding a CMS menu item is not sufficient authorization.

Every privileged operation must verify the authenticated user's role and permission on the server.

---

# 6. COMPLETE MOBILE APPLICATION FLOW

Implement the following end-to-end user journey.

## 6.1 Splash screen

Display:

- Original Tikuret logo.
- Tikuret / ትኩረት.
- Forest Green background or brand-compatible composition.
- Short animation.
- App initialization.
- Session validation.
  After initialization, navigate to onboarding or the authenticated home screen.

## 6.2 Language selection

Initially support:

- Amharic (default)
- English
  The user can change the language later in settings.

Language selection must update:

- Navigation labels.
- Buttons.
- Notifications.
- Educational content.
- Form labels.
- Assessment questions.
- Validation messages.
  Do not assume that translating the interface automatically translates CMS content.

Show a clear fallback when a particular lesson translation is unavailable.

## 6.3 Welcome and introduction

Introduce Tikuret.

Suggested Amharic messaging:

"ራስህን በተሻለ ሁኔታ ተረዳ። ትኩረትህን አሳድግ። በትንሽ እርምጃዎች ወደ ተሻለ ሕይወት ተራመድ።"

Explain that the platform provides educational resources and practical self-development strategies.

Do not claim to diagnose, treat, or cure ADHD.

## 6.4 Account registration

Implement:

- Email registration.
- Password login.
- Password recovery.
- Email verification.
- Secure session management.
- Logout.
- Account deletion.
- Optional guest experience.
  Design authentication so additional providers can be integrated later.

Collect only the information necessary for the service.

## 6.5 Consent and privacy

Before collecting assessment information, explain:

- What information is collected.
- Why it is collected.
- How it is used.
- How it is protected.
- How users can request access or deletion.
  Obtain explicit consent for sensitive assessment data.

Provide privacy policy and terms of service.

For users under 18, implement a separate age-appropriate pathway, appropriate guardian consent, and professional safeguarding requirements before enabling assessment functionality.

Do not use health-related assessment data for advertising.

## 6.6 User profile

Collect:

- Display name.
- Preferred language.
- Age range or date of birth only when genuinely necessary.
- Education or work context.
- Preferred learning schedule.
- Notification preferences.
  Do not collect unnecessary sensitive information.

## 6.7 Personal goals selection

Allow users to select multiple goals.

Suggested goals:

1. Focus and self-improvement.
2. Time and daily routines.
3. Education and learning.
4. Work and career development.
5. Relationships and communication.
6. Financial organization and money management.
7. Emotional regulation and stress management.
8. Self-acceptance and confidence.
9. Healthy lifestyle.
10. Other personal goals.
    Ask users to prioritize one to three goals.

The system must personalize the learning recommendations using these priorities.

## 6.8 ADHD educational self-assessment

Build a structured self-reflection and screening workflow.

It must never present a custom questionnaire as a clinically validated diagnostic test.

Separate:

A. Attention and inattention experiences.

B. Hyperactivity and impulsivity experiences.

C. Emotional and self-regulation needs.

D. Functional impact.

E. History and context.

Use a clearly explained frequency scale:

0 = Never
1 = Rarely
2 = Sometimes
3 = Often
4 = Very often

For the custom educational questionnaire, initially provide:

- Nine inattention questions.
- Nine hyperactivity/impulsivity questions.
- Six emotional/self-regulation questions.
  Ask about experiences during the preceding six months.

Ask additional questions concerning:

- Whether similar difficulties were present during childhood.
- Whether they occur in more than one environment.
- Work or education.
- Relationships.
- Household responsibilities.
- Financial organization.
- Sleep and self-care.
- Emotional wellbeing.
  Provide an option to skip questions when appropriate.

Provide an assessment progress indicator.

Show one question or a small group of related questions per screen.

Do not overwhelm the user.

### Assessment scoring

For the proposed custom questionnaire:

Inattention:
Maximum raw score = 36.

Hyperactivity/impulsivity:
Maximum raw score = 36.

Emotional/self-regulation:
Maximum raw score = 24.

These scores are descriptive self-reflection measures only.

Do not use them as diagnostic thresholds.

Do not automatically classify users into ADHD subtypes.

Do not assign mild, moderate, or severe ADHD.

If discussing symptom presentations, explain them educationally:

- Predominantly inattentive presentation.
- Predominantly hyperactive-impulsive presentation.
- Combined presentation.
  Clearly explain that only a qualified professional can assess and diagnose ADHD.

If using a validated instrument such as ASRS, keep its scoring and licensing requirements separate from the custom questionnaire. Do not invent an Amharic validation.

## 6.9 Assessment results

Create an accessible results screen with:

1. Self-reported attention experiences.
2. Self-reported hyperactivity/impulsivity experiences.
3. Emotional regulation needs.
4. Functional impact.
5. Personal goals.
6. Strengths.
7. Recommended learning modules.
8. Professional evaluation guidance.
   Use descriptive language.

Example:

"Your responses suggest that maintaining attention on a single task is an area where additional strategies may help."

Avoid statements such as:

"You have severe ADHD."

Include guidance that attention difficulties can have multiple causes and that persistent functional difficulties may warrant professional evaluation.

---

# 7. PERSONALIZATION ENGINE

Develop a rule-based recommendation engine initially.

Do not introduce AI as a dependency for the first release.

Use goals, self-reported needs, and learning preferences.

Examples:

If focus is a priority:
Recommend focus and attention lessons.

If time management is a priority:
Recommend task planning and time-management lessons.

If relationships are a priority:
Recommend communication and relationship modules.

If emotional regulation is a priority:
Recommend emotional awareness and stress-management lessons.

If education is a priority:
Recommend study strategies, task breakdown, and memory-support lessons.

If finance is a priority:
Recommend budgeting routines, spending awareness, reminders, and financial organization.

Allow users to modify their goals at any time.

Save recommendation reasons so users understand why a lesson was suggested.

---

# 8. CURRICULUM AND LEARNING SYSTEM

Build a CMS-driven curriculum.

The initial learning program contains eight modules and approximately 32 lessons overall.

The mobile app must not hardcode course names, lessons, or content.

Retrieve all published learning content from the backend API.

Use the following established module structure:

Module 1: ADHDን መረዳት

Module 2: ትኩረትን ማዳበር

Module 3: ጊዜንና ተግባራትን ማስተዳደር

Module 4: ስሜትንና ውጥረትን ማስተናገድ

Module 5: Content to be defined and approved by the project owner. Do not invent a final title.

Module 6: ግንኙነቶችንና ማህበራዊ ሕይወትን ማሻሻል

Module 7: ራስን መቀበልና ጥንካሬን ማዳበር

Module 8: የግል የADHD ሕይወት እቅድ

The CMS must allow module titles, descriptions, lessons, and ordering to change without updating the mobile application.

Module 1 may have more than four lessons if the existing approved curriculum requires it. The total lesson count must remain CMS-driven rather than artificially fixed.

## Lesson structure

Every lesson should support:

1. Lesson introduction.
2. Learning objectives.
3. Main educational explanation.
4. Practical examples.
5. Illustrations.
6. Audio or video where available.
7. Practical exercise.
8. Reflection questions.
9. Key takeaway.
10. Knowledge check.
11. Completion tracking.
    Target approximately five to eight minutes per lesson, adjustable by the content editor.

## Learning interactions

Implement:

- Lesson bookmarking.
- Lesson completion.
- Lesson progress.
- Module completion.
- Quiz attempts.
- Quiz explanations.
- Reflection submissions.
- Download for offline access.
- Resume from the last reading position.
  Provide a pleasant lesson-reading experience with appropriate typography and progress indicators.

---

# 9. QUIZ AND ASSESSMENT SYSTEM

Support:

- Multiple-choice questions.
- Single-answer questions.
- True/false questions.
- Multiple-select questions.
- Scenario-based questions.
- Reflection questions.
  Each question must support:

- Question text.
- Localized content.
- Answer options.
- Correct answer where applicable.
- Explanation.
- Points.
- Order.
- Difficulty.
- Publication version.
  Store every attempt independently.

Provide immediate feedback or delayed feedback according to the quiz configuration.

Allow CMS editors to configure:

- Number of questions.
- Passing criteria.
- Retry limits.
- Feedback settings.
- Explanations.
- Randomized question order.
  Do not use educational quiz results to make medical diagnoses.

---

# 10. HOME DASHBOARD

Create a personalized mobile home screen.

Include:

- Greeting.
- Today's intention.
- Continue learning.
- Recommended lessons.
- Daily challenge.
- Focus timer shortcut.
- Daily reflection shortcut.
- Learning progress.
- Weekly activity.
- Achievement indicators.
  Suggested message:

"One thing at a time."

Amharic:

"በአንድ ጊዜ አንድ ነገር።"

Use the user's actual learning history and goals.

Do not use fake progress numbers.

Display appropriate empty states for new learners.

---

# 11. FOCUS TOOLKIT

Implement an interactive focus timer.

Allow:

- Five-minute session.
- Ten-minute session.
- Fifteen-minute session.
- Twenty-five-minute session.
- Custom duration.
  Features:

- Start.
- Pause.
- Resume.
- Reset.
- Session completion.
- Optional break.
- Task description.
- Distraction parking list.
- Session history.
  When the timer completes, record the focus session.

Do not depend on a running JavaScript timer to preserve progress if the app moves into the background.

Use reliable timestamps and app lifecycle handling.

Provide a gentle restart strategy:

1. Notice the distraction.
2. Write it down.
3. Return to the next small action.
   Track focus sessions rather than presenting total focus time as the only measure of success.

---

# 12. HABITS AND DAILY REFLECTION

Implement:

- Daily mood check-in.
- Daily reflection.
- Small daily goals.
- Habit tracking.
- Reminder scheduling.
- Weekly review.
- Personal notes.
  Example reflection questions:

- What went well today?
- What was difficult?
- What distracted me?
- What helped me focus?
- What is one small thing I want to try tomorrow?
  Reflection data is private.

Allow users to edit and delete their reflections.

---

# 13. PROGRESS AND ACHIEVEMENTS

Build a meaningful progress dashboard.

Show:

- Completed lessons.
- Completed modules.
- Quiz performance.
- Focus sessions.
- Habit consistency.
- Weekly learning activity.
- Personal goal progress.
  Use charts carefully.

Avoid competitive or shame-inducing mechanics.

Do not punish missed days.

Achievements should reward effort, learning, and consistency rather than perfection.

---

# 14. NOTIFICATIONS

Implement push notifications through Expo Notifications.

Notification categories:

- Daily learning reminders.
- Scheduled focus reminders.
- Habit reminders.
- New course content.
- Course completion.
- Optional weekly review.
  Users must control notification preferences.

Respect quiet hours and timezone settings.

Do not send unnecessary or excessive notifications.

---

# 15. OFFLINE-FIRST ARCHITECTURE

Offline functionality is a major product requirement.

The app must support:

- Downloading published lessons.
- Reading cached lessons.
- Cached images and media.
- Completing offline quizzes where supported.
- Recording focus sessions.
- Saving reflections.
- Saving lesson progress.
- Queueing pending synchronization operations.
  Use Expo SQLite for local persistence.

Implement an outbox-based synchronization architecture.

Each queued operation must include:

- Unique operation ID.
- User ID.
- Entity type.
- Entity ID.
- Operation type.
- Payload.
- Creation timestamp.
- Synchronization status.
- Retry count.
  Synchronization rules:

1. Detect network availability.
2. Retrieve pending operations.
3. Send them to the backend.
4. Use idempotency keys to prevent duplicates.
5. Process successful responses.
6. Retry temporary failures.
7. Resolve conflicting updates safely.
8. Update the local synchronization state.
   Use immutable activity records for events such as quiz attempts and focus sessions.

Do not overwrite historical records.

Provide a visible offline indicator.

---

# 16. CUSTOM NEXT.JS CMS

Develop a specialized administration platform.

## CMS dashboard

Display:

- Total courses.
- Total modules.
- Total lessons.
- Draft content.
- Published content.
- Pending review.
- Translation completeness.
- Recent content changes.

## Course management

CRUD operations:

- Create course.
- Edit course.
- Archive course.
- Publish course.
- Configure course order.
- Configure learning paths.

## Module management

Allow:

- Create module.
- Edit module.
- Set objectives.
- Set cover image.
- Set estimated duration.
- Configure ordering.
- Add and remove lessons.
- Manage translations.
- Preview mobile appearance.

## Lesson management

Build a block-based Tiptap editor.

Support:

- Headings.
- Paragraphs.
- Images.
- Illustrations.
- Audio.
- Video.
- Examples.
- Exercises.
- Reflection questions.
- Key takeaways.
- Knowledge checks.
  Allow editors to reorder content blocks.

Validate content before publication.

## Quiz management

Provide a dedicated quiz builder.

Support question types, answer options, explanations, ordering, scoring, and localized versions.

## Assessment management

Allow administrators to manage versioned self-reflection questions.

Require elevated permissions for changing assessment definitions.

Keep assessment versions immutable after they have been used by learners.

## Localization management

Support:

- Amharic.
- English.
  Provide side-by-side translation editing.

Show missing translations.

Do not automatically publish incomplete translations.

## Media library

Support:

- Images.
- Audio.
- Video.
- Documents.
- Illustrations.
  Store media in S3-compatible object storage.

Validate file types and size limits.

Generate thumbnails where appropriate.

## Editorial workflow

Implement:

Draft → Review → Approved → Published → Archived.

Record:

- Who created content.
- Who edited content.
- Who approved content.
- Who published content.
- Publication time.
- Version number.
  A change to published content must create a new draft version.

Never silently overwrite a published version used by learners.

## CMS roles

Implement granular permissions.

A translator must not be able to change assessment scoring or publish restricted content without the appropriate permission.

---

# 17. DATABASE DESIGN WITH PRISMA

Use PostgreSQL and Prisma.

Create a normalized relational schema with appropriate:

- Primary keys.
- Foreign keys.
- Unique constraints.
- Indexes.
- Composite indexes.
- Cascading rules.
- Soft-delete policies where appropriate.
- Created and updated timestamps.
- Version fields.
  Use UUID primary keys for main application entities.

Use database transactions for operations that modify multiple related records.

Use Decimal or integer minor units for any financial values if financial functionality is introduced.

Do not store assessment results as diagnostic labels.

## 17.1 Identity and access

### User

- id
- email
- passwordHash
- emailVerifiedAt
- status
- createdAt
- updatedAt
- deletedAt

### UserProfile

- id
- userId
- displayName
- preferredLanguage
- timezone
- dateOfBirth (nullable; only if required)
- learningPreferences (JSON)
- createdAt
- updatedAt

### Role

- id
- name
- description

### Permission

- id
- key
- description

### UserRole

- userId
- roleId

### RolePermission

- roleId
- permissionId

### Session

- id
- userId
- refreshTokenHash
- expiresAt
- revokedAt
- createdAt

### ConsentRecord

- id
- userId
- consentType
- documentVersion
- granted
- grantedAt
- withdrawnAt

### AuditLog

- id
- actorId
- action
- resourceType
- resourceId
- metadata
- createdAt

## 17.2 Personal goals and onboarding

### Goal

- id
- key
- name
- description
- icon
- isActive

### UserGoal

- id
- userId
- goalId
- priority
- createdAt

### UserStrength

- id
- userId
- description
- category
- createdAt

### OnboardingProgress

- id
- userId
- currentStep
- completedSteps
- completedAt
- updatedAt

## 17.3 Assessment system

### AssessmentDefinition

- id
- title
- description
- assessmentType
- version
- status
- scoringConfiguration
- createdAt
- publishedAt

### AssessmentSection

- id
- assessmentId
- title
- description
- order

### AssessmentQuestion

- id
- sectionId
- questionKey
- questionType
- isRequired
- order
- scoringWeight
- configuration

### AssessmentQuestionTranslation

- id
- questionId
- locale
- questionText
- helpText

### AssessmentOption

- id
- questionId
- optionKey
- score
- order

### AssessmentOptionTranslation

- id
- optionId
- locale
- label

### AssessmentAttempt

- id
- userId
- assessmentId
- assessmentVersion
- status
- startedAt
- completedAt

### AssessmentResponse

- id
- attemptId
- questionId
- answer
- score
- createdAt

### AssessmentResult

- id
- attemptId
- inattentionScore
- hyperactivityScore
- emotionalRegulationScore
- functionalImpact
- contextualInformation
- recommendationSummary
- calculatedAt

### FunctionalImpact

- id
- attemptId
- domain
- impactLevel
- description
  Never use the custom questionnaire scores to create a clinical diagnosis.

## 17.4 Learning content

### Course

- id
- slug
- status
- order
- createdAt
- updatedAt

### CourseTranslation

- id
- courseId
- locale
- title
- description
- introduction

### LearningModule

- id
- courseId
- slug
- order
- status
- estimatedDuration
- createdAt
- updatedAt

### ModuleTranslation

- id
- moduleId
- locale
- title
- description
- objectives

### Lesson

- id
- moduleId
- slug
- order
- estimatedDuration
- status
- contentVersion
- createdAt
- updatedAt

### LessonTranslation

- id
- lessonId
- locale
- title
- introduction
- contentBlocks
- keyTakeaway

### LearningPath

- id
- name
- description
- status

### LearningPathModule

- id
- learningPathId
- moduleId
- order

### MediaAsset

- id
- storageKey
- fileName
- mimeType
- fileSize
- mediaType
- altText
- metadata
- createdAt

## 17.5 Quizzes

### Quiz

- id
- lessonId
- title
- passingScore
- maxAttempts
- status

### QuizQuestion

- id
- quizId
- questionType
- order
- points
- configuration

### QuizQuestionTranslation

- id
- questionId
- locale
- questionText
- explanation

### QuizOption

- id
- questionId
- optionKey
- isCorrect
- order

### QuizOptionTranslation

- id
- optionId
- locale
- label

### QuizAttempt

- id
- userId
- quizId
- status
- score
- startedAt
- completedAt

### QuizAnswer

- id
- attemptId
- questionId
- selectedOptions
- isCorrect
- pointsAwarded

## 17.6 Learning progress

### UserEnrollment

- id
- userId
- courseId
- status
- enrolledAt
- completedAt

### ModuleProgress

- id
- userId
- moduleId
- status
- completionPercentage
- startedAt
- completedAt

### LessonProgress

- id
- userId
- lessonId
- status
- lastPosition
- completedAt
- updatedAt

### LessonBookmark

- id
- userId
- lessonId
- createdAt

### Recommendation

- id
- userId
- targetType
- targetId
- reason
- priority
- status
- createdAt

### UserActivity

- id
- userId
- activityType
- entityId
- metadata
- occurredAt

## 17.7 Focus and habits

### FocusSession

- id
- userId
- taskDescription
- plannedDuration
- actualDuration
- status
- startedAt
- completedAt

### FocusDistraction

- id
- focusSessionId
- description
- createdAt

### Habit

- id
- userId
- name
- description
- frequency
- status
- createdAt

### HabitEntry

- id
- habitId
- userId
- completedAt
- notes

### DailyReflection

- id
- userId
- reflectionDate
- mood
- proudOf
- challenges
- tomorrowIntention
- createdAt
- updatedAt

## 17.8 Notifications and synchronization

### DeviceToken

- id
- userId
- platform
- token
- isActive
- createdAt

### NotificationPreference

- id
- userId
- category
- enabled
- preferredTime
- quietHours

### Notification

- id
- userId
- type
- title
- body
- status
- scheduledAt
- sentAt

### SyncOperation

- id
- userId
- operationId
- entityType
- entityId
- operationType
- payload
- status
- createdAt
- processedAt
  Add appropriate unique constraints and indexes.

For example:

- User.email must be unique.
- AssessmentAttempt should reference the assessment version used.
- AssessmentResponse must not duplicate a question response within the same attempt unless explicitly supported.
- Quiz attempts must reference the quiz version used.
- SyncOperation.operationId must be unique per user.
- LessonProgress should have a unique userId + lessonId combination.
  Review the schema for normalization and data integrity before generating migrations.

---

# 18. API DESIGN

All endpoints must be versioned:

/api/v1/

Use REST conventions.

## Authentication

POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/refresh
POST /api/v1/auth/logout
POST /api/v1/auth/forgot-password
POST /api/v1/auth/reset-password
POST /api/v1/auth/verify-email

## User profile

GET /api/v1/users/me
PATCH /api/v1/users/me
DELETE /api/v1/users/me

## Onboarding

GET /api/v1/onboarding
POST /api/v1/onboarding/complete-step
POST /api/v1/onboarding/complete

## Goals

GET /api/v1/goals
GET /api/v1/users/me/goals
PUT /api/v1/users/me/goals

## Assessment

GET /api/v1/assessments
GET /api/v1/assessments/:id
POST /api/v1/assessments/:id/attempts
POST /api/v1/assessment-attempts/:id/responses
POST /api/v1/assessment-attempts/:id/complete
GET /api/v1/assessment-attempts/:id/results

## Learning

GET /api/v1/courses
GET /api/v1/courses/:id
GET /api/v1/modules
GET /api/v1/modules/:id
GET /api/v1/lessons/:id
GET /api/v1/lessons/:id/content

## Quizzes

GET /api/v1/lessons/:id/quiz
POST /api/v1/quizzes/:id/attempts
POST /api/v1/quiz-attempts/:id/answers
POST /api/v1/quiz-attempts/:id/submit
GET /api/v1/quiz-attempts/:id/results

## Progress

GET /api/v1/progress
GET /api/v1/progress/modules
GET /api/v1/progress/lessons
POST /api/v1/progress/lessons/:id/complete

## Focus

POST /api/v1/focus-sessions
PATCH /api/v1/focus-sessions/:id
GET /api/v1/focus-sessions

## Habits and reflections

GET /api/v1/habits
POST /api/v1/habits
POST /api/v1/habits/:id/entries
POST /api/v1/reflections
GET /api/v1/reflections

## Synchronization

POST /api/v1/sync
GET /api/v1/sync/status

## CMS administration

POST /api/v1/admin/courses
PATCH /api/v1/admin/courses/:id
POST /api/v1/admin/modules
PATCH /api/v1/admin/modules/:id
POST /api/v1/admin/lessons
PATCH /api/v1/admin/lessons/:id
POST /api/v1/admin/content/:id/submit-review
POST /api/v1/admin/content/:id/approve
POST /api/v1/admin/content/:id/publish
POST /api/v1/admin/media

Implement pagination, filtering, sorting, rate limiting, and standardized error responses.

Use OpenAPI to document all endpoints.

Use idempotency for operations that can be submitted repeatedly.

---

# 19. AUTHENTICATION AND SECURITY

Implement:

- Secure password hashing.
- Short-lived access tokens.
- Rotating refresh tokens.
- Refresh-token hashing in the database.
- Session revocation.
- Role-based access control.
- Rate limiting.
- Request validation.
- CORS restrictions.
- Security headers.
- Audit logs.
- File upload validation.
- Protection against unauthorized object access.
- Secure secret management.
  Do not store passwords or refresh tokens in plaintext.

For the mobile app, store sensitive credentials using Expo SecureStore.

For CMS authentication, use secure HTTP-only cookies or another appropriately protected administrator session mechanism.

Do not expose database credentials, CMS secrets, or private storage credentials to the mobile application.

Treat assessment responses, personal reflections, and profile information as sensitive data.

Implement data access, export, deletion, and consent withdrawal workflows.

---

# 20. CONTENT VERSIONING AND DATA INTEGRITY

Published course content must be versioned.

When an editor modifies a published lesson:

1. Create a new draft revision.
2. Preserve the currently published revision.
3. Allow the reviewer to compare changes.
4. Approve the new version.
5. Publish the new version.
6. Make the new version available to the mobile app.
7. Preserve references to the versions previously completed by learners.
   For assessment definitions and quiz configurations, preserve historical versions.

Do not retroactively reinterpret previous assessment attempts when questions or scoring rules change.

---

# 21. MOBILE NAVIGATION

Use bottom tab navigation.

Tabs:

1. Home
2. Learn
3. Focus
4. Progress
5. Profile
   Additional stack screens:

- Welcome
- Language selection
- Registration
- Login
- Consent
- Onboarding
- Goals
- Assessment introduction
- Assessment questions
- Assessment results
- Learning path
- Course details
- Module details
- Lesson reader
- Quiz
- Quiz results
- Daily reflection
- Habit details
- Notification settings
- Privacy settings
- Account management
  Make navigation consistent and accessible.

Support Android back navigation correctly.

---

# 22. ACCESSIBILITY AND INTERNATIONALIZATION

Support Amharic and English.

Requirements:

- RTL-ready architecture, even if initial supported languages are LTR.
- Correct Ethiopic font rendering.
- Dynamic text sizing.
- Screen-reader labels.
- Accessible controls.
- Keyboard accessibility in CMS.
- Sufficient contrast.
- Clear error messages.
- Appropriate touch target sizes.
- Localization of date, time, and number formatting.
  Never hardcode user-facing text directly inside components.

All interface text must use translation keys.

---

# 23. TESTING STRATEGY

Implement automated tests.

## Backend

- Unit tests for business logic.
- API integration tests.
- Authentication tests.
- Authorization tests.
- Assessment scoring tests.
- Quiz scoring tests.
- Database integrity tests.
- Synchronization tests.
- CMS publishing workflow tests.

## Mobile

- Component tests.
- Navigation tests.
- Form validation tests.
- Assessment flow tests.
- Lesson completion tests.
- Offline tests.
- Synchronization tests.

## CMS

- Form tests.
- Editor tests.
- Role and permission tests.
- Content publishing tests.
- Translation tests.
- Revision history tests.

## End-to-end scenarios

At minimum, test:

1. Register a new user.
2. Select Amharic.
3. Complete onboarding.
4. Select personal goals.
5. Complete a self-assessment.
6. View personalized recommendations.
7. Open a learning module.
8. Complete a lesson.
9. Take a quiz.
10. Complete a focus session.
11. Save a reflection.
12. Lose internet connectivity.
13. Continue reading downloaded content.
14. Restore internet connectivity.
15. Synchronize pending activities.
16. Verify progress on the server.
17. Update a lesson through the CMS.
18. Publish a new lesson version.
19. Verify that the mobile app receives the new version.

---

# 24. SEED DATA

Create realistic development seed data.

Seed:

- Initial roles and permissions.
- Default goals.
- Eight curriculum module records.
- Initial approved module titles where defined.
- Sample lessons.
- Amharic and English sample translations.
- Sample quizzes.
- Sample assessment definitions.
- Sample recommendation rules.
  Do not invent an approved Module 5 title.

Use clearly marked sample content for lessons that have not yet been approved.

Do not present sample assessment questions as validated clinical instruments.

Create a development administrator account through environment-configured seed credentials, not hardcoded production credentials.

---

# 25. PERFORMANCE AND SCALABILITY

Use:

- Database indexes.
- Efficient Prisma queries.
- Pagination.
- Selective field retrieval.
- Redis caching.
- Content caching.
- Image optimization.
- Lazy loading.
- Background processing.
- Connection pooling.
- Rate limiting.
  Do not introduce microservices prematurely.

Use a modular monolith that can be scaled independently at the deployment level.

Keep API contracts versioned.

Ensure that a large number of learners can access published course content without repeatedly querying expensive content structures.

---

# 26. DEPLOYMENT AND ENVIRONMENT MANAGEMENT

Provide:

- Development environment.
- Staging environment.
- Production environment.
  Example services:

admin.tikuret.com
api.tikuret.com
media.tikuret.com

Use Docker Compose for local development.

Create independent deployment configurations for:

- Mobile.
- CMS.
- API.
- Database.
- Redis.
- Background worker.
  Provide:

- .env.example files.
- Dockerfiles.
- Health checks.
- Database migration scripts.
- Backup scripts.
- Restore documentation.
- GitHub Actions workflows.
- EAS build configuration.
  Never commit real secrets.

Ensure migrations can be deployed safely.

---

# 27. DEVELOPMENT PHASES

Do not attempt to generate the entire project in one uncontrolled code-generation operation.

Work in the following phases.

## Phase 1 — Architecture and foundation

- Inspect repository.
- Establish monorepo.
- Configure pnpm.
- Configure Turborepo.
- Configure TypeScript.
- Configure linting and formatting.
- Create shared packages.
- Establish environment configuration.
- Create architecture documentation.
  Deliverable: A working monorepo with independently runnable application shells.

## Phase 2 — Database and backend foundation

- Design Prisma schema.
- Validate relationships.
- Create migrations.
- Implement database connection.
- Implement Hono application.
- Implement error handling.
- Implement authentication.
- Implement authorization.
- Generate OpenAPI documentation.
- Generate shared API client.
  Deliverable: Working authenticated API.

## Phase 3 — Custom CMS

- Build admin dashboard.
- Implement administrator authentication.
- Implement roles and permissions.
- Implement course builder.
- Implement module builder.
- Implement lesson editor.
- Implement quiz builder.
- Implement translations.
- Implement media library.
- Implement publishing workflow.
- Implement content versioning.
  Deliverable: Functional content-management system.

## Phase 4 — Mobile application foundation

- Configure Expo.
- Implement design system.
- Implement navigation.
- Implement language selection.
- Implement onboarding.
- Implement registration and login.
- Implement profile management.
- Connect mobile app to Hono.
  Deliverable: Functional mobile application shell and onboarding.

## Phase 5 — Assessment and personalization

- Implement self-assessment.
- Implement assessment persistence.
- Implement scoring.
- Implement functional impact.
- Implement recommendation engine.
- Implement personalized results.
  Deliverable: Complete assessment-to-recommendation workflow.

## Phase 6 — Learning engine

- Implement course browsing.
- Implement lesson reader.
- Implement lesson blocks.
- Implement quizzes.
- Implement progress tracking.
- Implement bookmarking.
- Implement lesson recommendations.
  Deliverable: Complete learning experience.

## Phase 7 — Focus and engagement

- Focus timer.
- Daily reflection.
- Habit tracking.
- Reminders.
- Notifications.
- Progress dashboard.
- Achievements.
  Deliverable: Complete self-development toolkit.

## Phase 8 — Offline functionality

- Local SQLite schema.
- Content downloads.
- Offline progress.
- Offline quiz support.
- Outbox synchronization.
- Conflict resolution.
- Retry handling.
  Deliverable: Reliable offline-first experience.

## Phase 9 — Testing and release

- Unit tests.
- Integration tests.
- E2E tests.
- Security review.
- Accessibility review.
- Performance testing.
- Production deployment.
- Android release preparation.
- iOS release preparation.
  Deliverable: Production-ready release candidate.

---

# 28. IMPLEMENTATION RULES

These rules are mandatory.

1. Do not generate a static mockup and call it a completed application.
2. Do not use fake API responses in production features.
3. Do not hardcode course content inside mobile components.
4. Do not bypass the Hono API for database operations.
5. Do not create a separate business-logic backend inside Next.js.
6. Do not duplicate database schemas across applications.
7. Do not put secrets in client-side code.
8. Do not introduce unnecessary microservices.
9. Do not downgrade existing dependencies.
10. Do not use deprecated React Native APIs.
11. Do not invent clinical diagnostic logic.
12. Do not invent the missing Module 5 title.
13. Do not discard the supplied Tikuret logo.
14. Do not change the established Forest Green primary palette.
15. Do not mark unfinished features as completed.
16. Implement useful empty, loading, success, and error states.
17. Keep code modular and maintainable.
18. Validate all external input.
19. Add tests for critical business logic.
20. Document all architectural decisions.
    Use strict TypeScript. Avoid `any` unless there is a clearly documented reason.

Use transactions for multi-record operations.

Use appropriate database constraints instead of relying entirely on application validation.

---

# 29. REQUIRED PROJECT DELIVERABLES

At the end of development, provide:

1. Complete pnpm monorepo.
2. React Native Android/iOS application.
3. Next.js CMS.
4. Hono backend API.
5. Prisma database schema.
6. Database migrations.
7. Seed scripts.
8. Shared contracts.
9. OpenAPI documentation.
10. Offline synchronization implementation.
11. Authentication and authorization.
12. Unit and integration tests.
13. End-to-end test scenarios.
14. Docker configurations.
15. CI/CD workflows.
16. Environment examples.
17. Deployment instructions.
18. Administrator documentation.
19. Mobile user documentation.
20. Architecture diagrams.
21. Database ERD.
22. API reference.

---

# 30. STARTING INSTRUCTIONS

Start by inspecting the repository and available assets.

Do not immediately generate all application features.

First:

1. Analyze the existing repository.
2. Confirm the available logo and brand assets.
3. Propose the final architecture.
4. Create the monorepo.
5. Establish package dependencies.
6. Create the Prisma schema.
7. Validate the schema and generate migrations.
8. Implement the API foundation.
9. Implement the CMS foundation.
10. Implement the mobile foundation.
    After each phase:

- Run type checking.
- Run linting.
- Run relevant tests.
- Fix errors before continuing.
- Update the documentation.
- Report completed functionality and outstanding work.
  Keep the project runnable at every development milestone.

Do not claim a feature is implemented until its actual functionality and tests are complete.

**FINAL PRODUCT VISION**

Tikuret should become a polished, trustworthy, culturally relevant Ethiopian learning and self-development platform.

It should help users understand themselves, discover practical strategies, improve focus, manage daily life, build healthy habits, and make meaningful progress through small achievable steps.

The experience must be compassionate, accessible, educational, private, and evidence-informed.

Build Tikuret as a long-term product, not a disposable prototype.
