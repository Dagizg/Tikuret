# Database ERD

```mermaid
erDiagram
  USER ||--o| USER_PROFILE : has
  USER ||--o{ USER_ROLE : assigned
  ROLE ||--o{ USER_ROLE : contains
  ROLE ||--o{ ROLE_PERMISSION : grants
  PERMISSION ||--o{ ROLE_PERMISSION : defines
  USER ||--o{ SESSION : owns
  USER ||--o{ CONSENT_RECORD : grants
  USER ||--o{ ASSESSMENT_ATTEMPT : starts
  ASSESSMENT_DEFINITION ||--o{ ASSESSMENT_ATTEMPT : versions
  ASSESSMENT_ATTEMPT ||--o{ ASSESSMENT_RESPONSE : records
  USER ||--o{ USER_ENROLLMENT : enrolls
  COURSE ||--o{ USER_ENROLLMENT : offers
  COURSE ||--o{ LEARNING_MODULE : contains
  LEARNING_MODULE ||--o{ MODULE_TOPIC : tagged
  TOPIC ||--o{ MODULE_TOPIC : groups
  TOPIC ||--o{ TOPIC_TRANSLATION : localized
  LEARNING_MODULE ||--o{ LESSON : contains
  LESSON ||--o{ QUIZ : checks
  QUIZ ||--o{ QUIZ_ATTEMPT : receives
  USER ||--o{ LESSON_PROGRESS : tracks
  USER ||--o{ FOCUS_SESSION : records
  USER ||--o{ DAILY_REFLECTION : writes
  USER ||--o{ HABIT : creates
  HABIT ||--o{ HABIT_ENTRY : logs
  USER ||--o{ SYNC_OPERATION : queues
  USER ||--o{ CONTENT_REVISION : authors
```

The authoritative definitions are in [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).
