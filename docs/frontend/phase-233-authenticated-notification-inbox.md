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

This phase is a code change on a feature branch until its pull request checks pass and it is merged. It does not establish a live deployment or full ULMS ecosystem completion.
