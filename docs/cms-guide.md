# Tikuret CMS guide

The CMS at `apps/admin` is a presentation client. All content, permissions,
workflow transitions, and audit writes go through the Hono API.

## Roles and permissions

Permissions are enforced server-side. The important content permissions are:

- `content.view` — read CMS content and analytics.
- `content.edit` — create draft revisions and edit metadata.
- `content.approve` — approve submitted revisions.
- `content.publish` — publish approved revisions.
- `assessment.manage` — create and edit assessment definitions.
- `media.manage` — manage registered media assets.

Translator roles can edit permitted translation drafts but cannot approve or
publish content unless those permissions are explicitly assigned.

## Editorial workflow

Content follows `DRAFT → IN_REVIEW → APPROVED → PUBLISHED → ARCHIVED`.
Editing a published course, module, or lesson creates a new `ContentRevision`.
The currently published translation remains unchanged until the new revision is
approved and published. Every revision stores its author, reviewer, publisher,
version, locale, and timestamps.

Assessment versions are immutable after learner attempts exist. Create a new
version for scoring or question changes so historical attempts retain their
original interpretation.

## Module learning flow builder

The Modules page includes the curriculum flow builder for each module. Select a
module, add cards, reorder them, and save the sequence. Every card has one of
four categories:

- **Lesson** — links to a lesson in the selected module.
- **Reflection** — carries a learner-facing self-reflection prompt.
- **Brain Hack** — carries a practical strategy learners can try.
- **Quiz** — links to a knowledge check in the selected module.

The builder edits Amharic and English card text through the language switch
next to the sequence heading. Both translations are saved on each card; titles
are required in both locales, and reflection/brain-hack prompts are required in
both locales. Lesson and quiz cards validate that the selected reference belongs
to the same module. Validation highlights the invalid card and switches to the
locale with the first issue before saving.

Saving `PUT /api/v1/admin/modules/{id}/card-flow` replaces the ordered
`cardFlow` array on the module, normalizes order and translations, writes an
audit log entry, and applies immediately to learners without creating a
translation revision. The learner module screen renders this sequence in order:
lesson cards open the next lesson stage, quiz cards open the linked knowledge
check, and reflection/brain-hack cards expand inline. When a module has an empty
flow, the mobile app keeps the legacy lesson-stage list as a fallback.

The lesson editor exposes the structured lesson blocks from the curriculum:
learning objectives, main content, practical examples, practical exercise,
reflection prompts, and key takeaway. These blocks are what learners read in
the lesson stages and are also the source of default flow card text in the
seed.

## Localization and media

Amharic and English are stored as separate translation rows for courses,
modules, and lessons. Module flow cards store both locales inside the module's
`cardFlow` JSON with Amharic as the fallback for legacy single-language cards.
Publication validation rejects incomplete quiz and assessment translations.
Media records validate category, MIME type, and URL; production storage should
use the configured S3-compatible object store and signed upload URLs.

## Operational checks

Before publishing, verify both locales, preview lesson blocks, confirm quiz
scoring, and review the revision audit trail. Never edit a published row in
place.
