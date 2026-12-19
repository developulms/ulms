# Phase 233 — authenticated tenant notification inbox

## Scope delivered in this phase

This phase adds the first persisted in-app notification slice to the whole-project frontend:

- NotificationsModule is mounted in the API application.
- GET /notifications/me returns a bounded inbox and unread count for the authenticated subject in the trusted active tenant.
- PATCH /notifications/me/:notificationId/read changes only the authenticated recipient's own read state.
- POST /notifications requires the explicit communications.notification.send permission and an active recipient membership in the same tenant.
- Notification persistence and the corresponding outbox event are written in one MongoDB transaction.
- Migration 0051 creates or hardens the strict tenant-owned collection and indexes inbox and unread lookups.
- The frontend Notifications route now renders AuthenticatedNotificationsWorkspace, validates API responses, refreshes on tenant changes, clears state on session expiry and reports server errors.
- Automated API service, migration and frontend route/contract tests cover the initial slice.

## Security and delivery boundaries

All inbox reads and read-state mutations are scoped to the current subject and active tenant through the tenant collection boundary. Sending requires a server permission and a recipient with active membership in the same tenant. The UI does not claim that a message has been delivered externally.

This phase implements persisted in-app notification records only. It does not implement email, SMS, push providers, audience targeting, user preferences, delivery receipts, provider retries, dead-letter recovery, notification templates, scheduled campaigns or a complete communications center. The outbox event is a durable integration signal; the existing generic outbox webhook transport is not itself proof of a notification provider delivery.

## Acceptance still required

- Run exact-head API typecheck, workspace build, tests, CodeQL, dependency review and repository governance.
- Add replica-set HTTP integration coverage for authenticated inbox isolation, membership validation, read-state ownership, transactional outbox writes and cross-tenant negative cases.
- Verify migration 0051 against the target replica-set deployment.
- Configure and verify the actual provider adapters and delivery worker before claiming external delivery.
- Perform authenticated browser acceptance for at least two tenant members and prove that one member cannot read or mutate another member's inbox.
- Keep the 91-module register status unchanged until all module acceptance requirements, including live authenticated deployment, are met.

## Evidence boundary

This phase is merged into the active `main` branch. It does not establish a live deployment or full ULMS ecosystem completion.


## Merge and exact-head verification — 19 December 2026

PR [#654](https://github.com/developulms/ulms/pull/654) was merged to `main` as `344d375841f9c5561902b1469b8ecfb00c088bb5`.

The following exact-head workflows completed successfully before merge:

- ULMS continuous integration
- ULMS API container image
- CodeQL
- Dependency review
- Repository governance

The phase is merged and integrated into the active repository. The acceptance boundaries above remain in force: external provider delivery, browser acceptance against a live deployment, provider retries/receipts/preferences/targeting/campaigns and complete communications lifecycle are still outstanding. The 91-module register remains at 0 verified modules.

 
## Frontend creation-response integrity correction — 19 December 2026

A follow-up review found that the sender form treated any fulfilled HTTP request as success without validating the returned persisted-notification record. The frontend now requires a valid UUID notification ID, parseable creation timestamp and the explicit `in-app-persisted` delivery state before clearing the form or displaying its success message. Recipient/title/body values are trimmed before submission. A regression test asserts that invalid creation responses cannot be reported as successful.

- Frontend correction: `9133722e46fde77d836d244b6ee484f49a1d8331`.
- Regression test: `c3c872135d11eeb594a3775a4a8d887656196d1b`.
- This does not imply email/SMS/push delivery. Provider adapters, delivery workers, receipts, retries, targeting, preferences and live browser acceptance remain outstanding.

 
## Inbox/composer feedback isolation correction — 19 December 2026

A UI review found that inbox loading/read errors and sender-form success/errors shared one message state and were rendered in both panels. The workspace now keeps inbox feedback and composer feedback in separate state channels, so a send result cannot be duplicated as an inbox alert and inbox refreshes cannot erase sender feedback. Tenant changes and session expiry clear composer feedback along with sensitive form state. Regression coverage verifies the independent state/render paths.

- Frontend correction: `c73c43e01100e22eb8919787b3120c18a73ade76`.
- Regression test: `949b51e5dd5ad77f01e0d95f5305e3c7f3c00a9d`.
- Exact-head CI is pending; this correction is not yet accepted as passing.

 
## Read-state single-flight protection — 19 December 2026

The inbox previously allowed repeated clicks on a notification's Mark read action while the PATCH request was still pending. The workspace now tracks in-flight read mutations by notification ID, disables the matching action, prevents duplicate requests for that item, and clears pending state when the active request finishes or the tenant/session context changes. A regression test covers the single-flight guard, disabled state and cleanup.

- Frontend correction: `0f28d4d9855953d0c57f70c9457866c99a2ba99a`.
- Regression test: `85c79461a1ffc4fc0e1117a1ce5094177e142342`.
- Validation is pending on these exact commits.

 
## Recipient eligibility and input rejection regression coverage — 19 December 2026

The notification service test suite now explicitly asserts that missing active recipient membership rejects creation without inserting a notification or outbox event. It also covers rejection of path-like recipient identifiers and unsupported categories, again asserting no persistence side effects.

- Regression test commit: `38f92ae9baddc50c57f291eeb4aae79450b5cb55`.
- Exact-head CI is pending; this is test coverage, not a claim that external delivery or full communications acceptance is complete.
