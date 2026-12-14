# Database

Prisma is the only application data schema. The schema includes identity and RBAC, consent, goals, onboarding, educational assessments, learning content, quizzes, progress, focus sessions, reflections, and synchronization.

Sensitive assessment responses must remain private and are never modeled as diagnoses.

Run migrations with:

```bash
pnpm --filter @tikuret/api prisma:migrate
```
