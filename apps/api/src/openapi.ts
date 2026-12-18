type Operation = {
  summary: string;
  tags: string[];
  security?: Array<Record<string, string[]>>;
  parameters?: Array<Record<string, unknown>>;
  requestBody?: Record<string, unknown>;
  responses?: Record<string, unknown>;
};

const secured = [{ bearerAuth: [] }];

function op(summary: string, tag: string, options: Partial<Operation> = {}): Operation {
  return {
    summary,
    tags: [tag],
    security: options.security ?? secured,
    ...options,
  };
}

const pathParameter = (name: string, description: string) => ({
  name,
  in: "path",
  required: true,
  description,
  schema: { type: "string" },
});

const localeParameter = {
  name: "locale",
  in: "query",
  required: false,
  description: "Content language. Defaults to Amharic.",
  schema: { type: "string", enum: ["am", "en"] },
};

const jsonBody = (schema: Record<string, unknown>) => ({
  required: true,
  content: { "application/json": { schema } },
});

const ok = (description = "Successful response") => ({ description });

const paths: Record<string, Record<string, Operation>> = {
  "/health": {
    get: op("Check API and database health", "System", { security: [], responses: { "200": ok("Service healthy"), "503": ok("Database unavailable") } }),
  },
  "/api/v1/openapi.json": {
    get: op("Return this OpenAPI document", "System", { security: [] }),
  },

  "/api/v1/auth/register": {
    post: op("Register a learner account", "Authentication", { security: [], requestBody: jsonBody({ $ref: "#/components/schemas/RegisterInput" }), responses: { "201": ok("Account created and session issued") } }),
  },
  "/api/v1/auth/login": {
    post: op("Log in and issue a session", "Authentication", { security: [], requestBody: jsonBody({ $ref: "#/components/schemas/LoginInput" }) }),
  },
  "/api/v1/auth/refresh": {
    post: op("Rotate a refresh token", "Authentication", { security: [], requestBody: jsonBody({ type: "object", required: ["refreshToken"], properties: { refreshToken: { type: "string" } } }) }),
  },
  "/api/v1/auth/logout": {
    post: op("Revoke the current session", "Authentication"),
  },
  "/api/v1/auth/forgot-password": {
    post: op("Send a password reset code", "Authentication", { security: [], requestBody: jsonBody({ type: "object", required: ["email"], properties: { email: { type: "string", format: "email" } } }) }),
  },
  "/api/v1/auth/reset-password": {
    post: op("Reset a password with a code", "Authentication", { security: [], requestBody: jsonBody({ type: "object", required: ["token", "password"], properties: { token: { type: "string" }, password: { type: "string", minLength: 10 } } }) }),
  },
  "/api/v1/auth/verify-email": {
    post: op("Verify an email address", "Authentication", { security: [], requestBody: jsonBody({ type: "object", required: ["token"], properties: { token: { type: "string" } } }) }),
  },
  "/api/v1/auth/resend-verification": {
    post: op("Resend an email verification code", "Authentication"),
  },
  "/api/v1/auth/guardian-consent": {
    post: op("Confirm guardian consent with a code", "Authentication", { security: [], requestBody: jsonBody({ type: "object", required: ["token"], properties: { token: { type: "string" } } }) }),
  },

  "/api/v1/users/me": {
    get: op("Get the signed-in learner profile", "Learner"),
    patch: op("Update profile, preferences, or date of birth", "Learner"),
    delete: op("Deactivate the account and revoke sessions", "Learner"),
  },
  "/api/v1/users/me/goals": {
    get: op("List the learner's selected goals", "Learner"),
  },
  "/api/v1/users/me/assessment-attempts": {
    get: op("List the learner's own reflection attempts", "Learner"),
  },
  "/api/v1/goals": {
    get: op("List available learning goals", "Learner"),
  },
  "/api/v1/onboarding": {
    get: op("Get onboarding state", "Learner"),
  },
  "/api/v1/onboarding/complete-step": {
    post: op("Record an onboarding step", "Learner"),
  },
  "/api/v1/onboarding/complete": {
    post: op("Complete onboarding and select goals", "Learner"),
  },
  "/api/v1/consents": {
    get: op("List consent records", "Learner"),
    post: op("Record or withdraw consent", "Learner", { requestBody: jsonBody({ $ref: "#/components/schemas/ConsentInput" }), responses: { "201": ok("Consent recorded"), "202": ok("Guardian verification sent") } }),
  },
  "/api/v1/home": {
    get: op("Get the learner home summary", "Learner"),
  },
  "/api/v1/progress": {
    get: op("Get aggregated learning progress", "Learner"),
  },
  "/api/v1/progress/lessons/{id}": {
    get: op("Get lesson progress", "Learner", { parameters: [pathParameter("id", "Lesson id or slug")] }),
  },
  "/api/v1/progress/lessons/{id}/complete": {
    post: op("Mark a lesson complete", "Learner", { parameters: [pathParameter("id", "Lesson id or slug")] }),
  },
  "/api/v1/progress/lessons/{id}/stages/{stage}/complete": {
    post: op("Complete an unlocked lesson card", "Learner", {
      parameters: [
        pathParameter("id", "Lesson id"),
        pathParameter("stage", "Lesson card stage"),
      ],
    }),
  },
  "/api/v1/recommendations": {
    get: op("List active module recommendations", "Learner"),
  },

  "/api/v1/courses": {
    get: op("List published courses", "Content", { security: [], parameters: [localeParameter] }),
  },
  "/api/v1/topics": {
    get: op("List topic categories with their published modules", "Content", { security: [], parameters: [localeParameter] }),
  },
  "/api/v1/courses/{id}": {
    get: op("Get a published course", "Content", { security: [], parameters: [pathParameter("id", "Course id or slug"), localeParameter] }),
  },
  "/api/v1/modules": {
    get: op("List published modules", "Content", { security: [], parameters: [localeParameter] }),
  },
  "/api/v1/modules/{id}": {
    get: op("Get a published module", "Content", {
      security: [],
      parameters: [pathParameter("id", "Module id or slug"), localeParameter],
      responses: {
        "200": {
          description: "Module content with an ordered localized cardFlow resolved for the requested locale. Cards referencing unpublished or missing lessons/quizzes are omitted.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  id: { type: "string", format: "uuid" },
                  slug: { type: "string" },
                  order: { type: "integer" },
                  cardFlow: { type: "array", items: { $ref: "#/components/schemas/ModuleCard" } },
                  lessons: { type: "array", items: { type: "object" } },
                },
              },
            },
          },
        },
        "404": ok("Published module not found"),
      },
    }),
  },
  "/api/v1/lessons/{id}": {
    get: op("Get a published lesson", "Content", { security: [], parameters: [pathParameter("id", "Lesson id or slug"), localeParameter] }),
  },
  "/api/v1/lessons/{id}/content": {
    get: op("Get structured lesson content", "Content", { security: [], parameters: [pathParameter("id", "Lesson id or slug"), localeParameter] }),
  },
  "/api/v1/lessons/{id}/bookmark": {
    post: op("Toggle a lesson bookmark", "Learner", { parameters: [pathParameter("id", "Lesson id or slug")] }),
  },
  "/api/v1/learning-paths": {
    get: op("List published learning paths", "Content", { security: [], parameters: [localeParameter] }),
  },
  "/api/v1/lessons/{id}/quiz": {
    get: op("Get the published lesson knowledge check without answers", "Quizzes", { parameters: [pathParameter("id", "Lesson id or slug"), localeParameter] }),
  },
  "/api/v1/quizzes/{id}/attempts": {
    post: op("Start a knowledge-check attempt", "Quizzes", { parameters: [pathParameter("id", "Quiz id")] }),
  },
  "/api/v1/quiz-attempts/{id}": {
    get: op("Get an in-progress attempt", "Quizzes", { parameters: [pathParameter("id", "Attempt id"), localeParameter] }),
  },
  "/api/v1/quiz-attempts/{id}/answers": {
    post: op("Save answers, optionally returning immediate feedback", "Quizzes", { parameters: [pathParameter("id", "Attempt id"), localeParameter], requestBody: jsonBody({ $ref: "#/components/schemas/QuizAnswersInput" }) }),
  },
  "/api/v1/quiz-attempts/{id}/submit": {
    post: op("Submit and grade an attempt", "Quizzes", { parameters: [pathParameter("id", "Attempt id"), localeParameter] }),
  },
  "/api/v1/quiz-attempts/{id}/results": {
    get: op("Get graded attempt results", "Quizzes", { parameters: [pathParameter("id", "Attempt id"), localeParameter] }),
  },

  "/api/v1/assessments": {
    get: op("List published reflection assessments", "Assessments", { parameters: [localeParameter] }),
  },
  "/api/v1/assessments/{id}": {
    get: op("Get a reflection assessment and its questions", "Assessments", { parameters: [pathParameter("id", "Assessment id"), localeParameter] }),
  },
  "/api/v1/assessments/{id}/attempts": {
    post: op("Start a reflection attempt after consent checks", "Assessments", { parameters: [pathParameter("id", "Assessment id")], responses: { "201": ok("Attempt created"), "403": ok("Sensitive or guardian consent required") } }),
  },
  "/api/v1/assessment-attempts/{id}": {
    get: op("Get an in-progress reflection attempt", "Assessments", { parameters: [pathParameter("id", "Attempt id"), localeParameter] }),
  },
  "/api/v1/assessment-attempts/{id}/responses": {
    post: op("Save reflection responses incrementally", "Assessments", { parameters: [pathParameter("id", "Attempt id")], requestBody: jsonBody({ $ref: "#/components/schemas/AssessmentResponsesInput" }) }),
  },
  "/api/v1/assessment-attempts/{id}/results": {
    get: op("Get descriptive reflection results", "Assessments", { parameters: [pathParameter("id", "Attempt id"), localeParameter] }),
  },

  "/api/v1/focus-sessions": {
    get: op("List recent focus sessions", "Practice"),
    post: op("Start a focus session", "Practice"),
  },
  "/api/v1/focus-sessions/{id}": {
    patch: op("Pause, resume, or complete a focus session", "Practice", { parameters: [pathParameter("id", "Focus session id")] }),
  },
  "/api/v1/focus-sessions/{id}/distractions": {
    post: op("Log a distraction during a focus session", "Practice", { parameters: [pathParameter("id", "Focus session id")] }),
  },
  "/api/v1/reflections": {
    get: op("List daily reflections", "Practice"),
    post: op("Create or update today's reflection", "Practice"),
  },
  "/api/v1/reflections/{id}": {
    delete: op("Delete a daily reflection", "Practice", { parameters: [pathParameter("id", "Reflection id")] }),
  },
  "/api/v1/habits": {
    get: op("List habits and recent check-ins", "Practice"),
    post: op("Create a habit", "Practice"),
  },
  "/api/v1/habits/{id}": {
    patch: op("Update a habit", "Practice", { parameters: [pathParameter("id", "Habit id")] }),
    delete: op("Delete a habit", "Practice", { parameters: [pathParameter("id", "Habit id")] }),
  },
  "/api/v1/habits/{id}/entries": {
    post: op("Check in for a habit", "Practice", { parameters: [pathParameter("id", "Habit id")] }),
  },
  "/api/v1/habits/{id}/entries/{entryId}": {
    delete: op("Remove a habit check-in", "Practice", { parameters: [pathParameter("id", "Habit id"), pathParameter("entryId", "Habit entry id")] }),
  },

  "/api/v1/notification-preferences": {
    get: op("Get notification preferences with quiet hours", "Notifications", { parameters: [localeParameter] }),
    put: op("Save notification preferences", "Notifications", { parameters: [localeParameter] }),
  },
  "/api/v1/device-tokens": {
    post: op("Register a push device token", "Notifications"),
  },
  "/api/v1/device-tokens/{id}": {
    delete: op("Deactivate a push device token", "Notifications", { parameters: [pathParameter("id", "Device token id")] }),
  },
  "/api/v1/notifications": {
    get: op("List in-app notifications", "Notifications"),
  },
  "/api/v1/notifications/{id}/read": {
    post: op("Mark a notification as read", "Notifications", { parameters: [pathParameter("id", "Notification id")] }),
  },

  "/api/v1/sync": {
    post: op("Apply queued offline operations idempotently", "Sync", { requestBody: jsonBody({ $ref: "#/components/schemas/SyncInput" }) }),
  },
  "/api/v1/sync/status": {
    get: op("Get sync operation status", "Sync"),
  },

  "/api/v1/admin/dashboard": {
    get: op("Get the CMS dashboard summary", "Admin"),
  },
  "/api/v1/admin/analytics": {
    get: op("Get aggregate analytics, coverage, and recent audit", "Admin"),
  },
  "/api/v1/admin/courses": {
    get: op("List courses for the CMS", "Admin"),
    post: op("Create a course", "Admin"),
  },
  "/api/v1/admin/courses/{id}": {
    patch: op("Update a course", "Admin", { parameters: [pathParameter("id", "Course id")] }),
  },
  "/api/v1/admin/courses/{id}/settings": {
    patch: op("Publish, archive, or reorder a course", "Admin", { parameters: [pathParameter("id", "Course id")] }),
  },
  "/api/v1/admin/modules": {
    get: op("List modules for the CMS", "Admin"),
    post: op("Create a module", "Admin"),
  },
  "/api/v1/admin/topics": {
    get: op("List topic categories for the CMS", "Admin"),
    post: op("Create a topic category", "Admin", {
      requestBody: jsonBody({ $ref: "#/components/schemas/TopicInput" }),
      responses: {
        "201": ok("Topic created"),
        "409": ok("Slug already in use"),
      },
    }),
  },
  "/api/v1/admin/topics/{id}": {
    patch: op("Update a topic category and its translations", "Admin", {
      parameters: [pathParameter("id", "Topic id")],
      requestBody: jsonBody({ $ref: "#/components/schemas/TopicInput" }),
      responses: {
        "200": ok("Topic updated"),
        "404": ok("Topic not found"),
        "409": ok("Slug already in use"),
      },
    }),
    delete: op("Delete a topic category and unlink it from modules", "Admin", {
      parameters: [pathParameter("id", "Topic id")],
      responses: {
        "204": ok("Topic deleted"),
        "404": ok("Topic not found"),
      },
    }),
  },
  "/api/v1/admin/topics/{id}/settings": {
    patch: op("Archive or restore a topic category", "Admin", {
      parameters: [pathParameter("id", "Topic id")],
      requestBody: jsonBody({ status: "PUBLISHED | ARCHIVED" }),
      responses: {
        "200": ok("Topic status updated"),
        "404": ok("Topic not found"),
      },
    }),
  },
  "/api/v1/admin/modules/{id}": {
    patch: op("Update a module", "Admin", { parameters: [pathParameter("id", "Module id")] }),
  },
  "/api/v1/admin/modules/{id}/settings": {
    patch: op("Publish, archive, or reorder a module", "Admin", { parameters: [pathParameter("id", "Module id")] }),
  },
  "/api/v1/admin/modules/{id}/card-flow": {
    put: op("Replace a module's ordered learning card flow", "Admin", {
      parameters: [pathParameter("id", "Module id")],
      requestBody: jsonBody({ $ref: "#/components/schemas/ModuleCardFlowInput" }),
      responses: {
        "200": ok("Card flow saved with normalized order and localized content"),
        "400": ok("Validation error or invalid lesson/quiz reference"),
        "404": ok("Module not found"),
      },
    }),
  },
  "/api/v1/admin/lessons": {
    get: op("List lessons for the CMS", "Admin"),
    post: op("Create a lesson", "Admin"),
  },
  "/api/v1/admin/lessons/{id}": {
    patch: op("Update a lesson", "Admin", { parameters: [pathParameter("id", "Lesson id")] }),
  },
  "/api/v1/admin/lessons/{id}/settings": {
    patch: op("Publish, archive, or reorder a lesson", "Admin", { parameters: [pathParameter("id", "Lesson id")] }),
  },
  "/api/v1/admin/quizzes": {
    get: op("List quizzes for the CMS", "Admin"),
    post: op("Create a quiz version with question configuration", "Admin"),
  },
  "/api/v1/admin/quizzes/{id}": {
    patch: op("Update a quiz version without learner attempts", "Admin", { parameters: [pathParameter("id", "Quiz id")] }),
    delete: op("Delete a quiz version without learner attempts", "Admin", { parameters: [pathParameter("id", "Quiz id")] }),
  },
  "/api/v1/admin/quizzes/{id}/publish": {
    post: op("Publish a quiz version", "Admin", { parameters: [pathParameter("id", "Quiz id")] }),
  },
  "/api/v1/admin/assessments": {
    get: op("List assessment versions", "Admin"),
    post: op("Create an assessment version", "Admin"),
  },
  "/api/v1/admin/assessments/{id}": {
    patch: op("Update a draft assessment version", "Admin", { parameters: [pathParameter("id", "Assessment id")] }),
  },
  "/api/v1/admin/assessments/{id}/publish": {
    post: op("Publish an assessment version", "Admin", { parameters: [pathParameter("id", "Assessment id")] }),
  },
  "/api/v1/admin/learning-paths": {
    get: op("List learning paths for the CMS", "Admin"),
    post: op("Create a learning path", "Admin"),
  },
  "/api/v1/admin/learning-paths/{id}": {
    patch: op("Update or publish a learning path", "Admin", { parameters: [pathParameter("id", "Learning path id")] }),
    delete: op("Delete a learning path", "Admin", { parameters: [pathParameter("id", "Learning path id")] }),
  },
  "/api/v1/admin/content/revisions": {
    get: op("List content revisions", "Admin"),
  },
  "/api/v1/admin/content/{id}/submit-review": {
    post: op("Submit content for review", "Admin", { parameters: [pathParameter("id", "Revision id")] }),
  },
  "/api/v1/admin/content/{id}/approve": {
    post: op("Approve content", "Admin", { parameters: [pathParameter("id", "Revision id")] }),
  },
  "/api/v1/admin/content/{id}/publish": {
    post: op("Publish approved content", "Admin", { parameters: [pathParameter("id", "Revision id")] }),
  },
  "/api/v1/admin/media": {
    get: op("List media assets", "Admin"),
    post: op("Register a media asset", "Admin"),
  },
  "/api/v1/admin/media/{id}": {
    delete: op("Remove a media asset reference", "Admin", { parameters: [pathParameter("id", "Media id")] }),
  },
  "/api/v1/admin/editors": {
    get: op("List CMS editors and roles", "Admin"),
  },
  "/api/v1/admin/roles": {
    get: op("List roles and permissions", "Admin"),
    post: op("Create a custom role", "Admin"),
  },
  "/api/v1/admin/roles/{id}": {
    patch: op("Update a role", "Admin", { parameters: [pathParameter("id", "Role id")] }),
    delete: op("Delete an unused role", "Admin", { parameters: [pathParameter("id", "Role id")] }),
  },
  "/api/v1/admin/users/{id}/roles": {
    put: op("Assign roles to a CMS user", "Admin", { parameters: [pathParameter("id", "User id")] }),
  },
};

export const openapiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Tikuret API",
    version: "1.0.0",
    description:
      "Educational attention and self-regulation platform. Reflection endpoints return descriptive self-report data only and never diagnose ADHD or assign subtypes.",
  },
  servers: [{ url: "http://localhost:4000" }],
  tags: [
    { name: "System" },
    { name: "Authentication" },
    { name: "Learner" },
    { name: "Content" },
    { name: "Quizzes" },
    { name: "Assessments" },
    { name: "Practice" },
    { name: "Notifications" },
    { name: "Sync" },
    { name: "Admin" },
  ],
  paths,
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      Error: {
        type: "object",
        required: ["error", "message"],
        properties: {
          error: { type: "string" },
          message: { type: "string" },
          details: { type: "array", items: { type: "object" } },
        },
      },
      RegisterInput: {
        type: "object",
        required: ["email", "password", "displayName"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string", minLength: 10 },
          displayName: { type: "string" },
          preferredLanguage: { type: "string", enum: ["am", "en"] },
        },
      },
      LoginInput: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string" },
        },
      },
      ConsentInput: {
        type: "object",
        required: ["consentType", "documentVersion", "granted"],
        properties: {
          consentType: { type: "string", enum: ["terms_privacy", "sensitive_assessment", "guardian_assessment", "notifications"] },
          documentVersion: { type: "string" },
          granted: { type: "boolean" },
          metadata: {
            type: "object",
            properties: { guardianEmail: { type: "string", format: "email" } },
          },
        },
      },
      QuizAnswersInput: {
        type: "object",
        required: ["answers"],
        properties: {
          answers: {
            type: "array",
            items: {
              type: "object",
              required: ["questionId"],
              properties: {
                questionId: { type: "string", format: "uuid" },
                selectedOptionIds: { type: "array", items: { type: "string", format: "uuid" }, maxItems: 20 },
                selfAssessment: { type: "string", enum: ["understood", "review"] },
              },
            },
          },
        },
      },
      AssessmentResponsesInput: {
        type: "object",
        required: ["responses"],
        properties: {
          responses: {
            type: "array",
            items: {
              type: "object",
              required: ["questionId"],
              properties: {
                questionId: { type: "string", format: "uuid" },
                optionKey: { type: "string" },
                skipped: { type: "boolean" },
              },
            },
          },
        },
      },
      TopicTranslationInput: {
        type: "object",
        required: ["locale", "title"],
        properties: {
          locale: { type: "string", enum: ["am", "en"] },
          title: { type: "string", minLength: 1, maxLength: 120 },
        },
      },
      TopicInput: {
        type: "object",
        required: ["slug", "order", "translations"],
        properties: {
          slug: { type: "string", pattern: "^[a-z0-9-]+$", maxLength: 100 },
          order: { type: "integer", minimum: 0, maximum: 10000 },
          translations: {
            type: "array",
            minItems: 1,
            maxItems: 2,
            items: { $ref: "#/components/schemas/TopicTranslationInput" },
          },
        },
      },
      ModuleCardTranslation: {
        type: "object",
        required: ["locale", "title"],
        properties: {
          locale: { type: "string", enum: ["am", "en"] },
          title: { type: "string", minLength: 1, maxLength: 160 },
          description: { type: "string", maxLength: 2000, default: "" },
        },
      },
      ModuleFlowCardInput: {
        type: "object",
        required: ["id", "type", "title"],
        properties: {
          id: { type: "string", format: "uuid" },
          type: { type: "string", enum: ["LESSON", "REFLECTION", "BRAIN_HACK", "QUIZ"] },
          title: { type: "string", minLength: 1, maxLength: 160 },
          description: { type: "string", maxLength: 2000, default: "" },
          translations: { type: "array", maxItems: 2, items: { $ref: "#/components/schemas/ModuleCardTranslation" } },
          lessonId: { type: "string", format: "uuid", description: "Required for LESSON cards; must belong to the module." },
          quizId: { type: "string", format: "uuid", description: "Required for QUIZ cards; must belong to a lesson in the module." },
        },
      },
      ModuleCardFlowInput: {
        type: "object",
        required: ["cards"],
        properties: {
          cards: {
            type: "array",
            maxItems: 100,
            items: { $ref: "#/components/schemas/ModuleFlowCardInput" },
            description: "Ordered sequence. Card ids must be unique. REFLECTION and BRAIN_HACK cards need learner-facing description or prompt text in the base or translated content.",
          },
        },
      },
      ModuleCard: {
        type: "object",
        required: ["id", "type", "order", "title", "description"],
        properties: {
          id: { type: "string", format: "uuid" },
          type: { type: "string", enum: ["LESSON", "REFLECTION", "BRAIN_HACK", "QUIZ"] },
          order: { type: "integer", minimum: 1 },
          title: { type: "string" },
          description: { type: "string" },
          contentLocale: { type: ["string", "null"], enum: ["am", "en", null] },
          translationFallback: { type: "boolean" },
          lessonId: { type: "string", format: "uuid" },
          quizId: { type: "string", format: "uuid" },
        },
      },
      SyncInput: {
        type: "object",
        required: ["operations"],
        properties: {
          operations: {
            type: "array",
            maxItems: 50,
            items: {
              type: "object",
              required: ["operationId", "entityType", "entityId", "operationType", "createdAt"],
              properties: {
                operationId: { type: "string", format: "uuid" },
                entityType: { type: "string", enum: ["lesson_progress", "reflection", "focus_session", "habit_entry", "quiz_attempt"] },
                entityId: { type: "string", format: "uuid" },
                operationType: { type: "string" },
                payload: { type: "object" },
                createdAt: { type: "string", format: "date-time" },
              },
            },
          },
        },
      },
    },
  },
};
