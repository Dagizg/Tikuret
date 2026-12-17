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

## Localization and media

Amharic and English are stored as separate translation rows. Publication
validation rejects incomplete quiz and assessment translations. Media records
validate category, MIME type, and URL; production storage should use the
configured S3-compatible object store and signed upload URLs.

## Operational checks

Before publishing, verify both locales, preview lesson blocks, confirm quiz
scoring, and review the revision audit trail. Never edit a published row in
place.
