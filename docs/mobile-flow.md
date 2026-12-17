# Mobile user flow

Tikuret uses Expo Router. The root stack initializes the bilingual resource
bundle, restores the session, and attempts outbox synchronization whenever the
app starts or returns to the foreground.

## Entry and authentication

1. `app/index.tsx` checks for a stored session.
2. New learners go to welcome, language selection, and onboarding.
3. Returning learners go to the authenticated tab layout.
4. Access and refresh tokens are stored with Expo SecureStore on Android/iOS.
5. The web export uses session storage only as a development fallback.

## Authenticated tabs

- Home: current intention, continue learning, recommendations, and activity.
- Learn: published courses, modules, lessons, and downloaded content.
- Focus: timestamp-based focus sessions and distraction parking.
- Progress: learning, quiz, focus, and habit activity.
- Profile: language, reminders, privacy, habits, and account management.

## Sensitive reflection flow

Assessment content is fetched from the API and is never embedded in the mobile
client. The learner must grant `sensitive_assessment` consent. Profiles with a
date of birth indicating a learner under 18 require guardian email verification
before an attempt can begin. Results are descriptive self-reflection summaries,
not diagnostic labels.

## Offline behavior

GET responses are cached in Expo SQLite. Mutations are written to the SQLite
outbox with an immutable operation ID, entity, payload, retry count, and status.
The visible offline banner is driven by the API service and is cleared after a
successful request. Pending operations are retried on reconnect and are
idempotently applied by `POST /api/v1/sync`.
