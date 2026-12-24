# COM-005 — User communication preferences

**Programme status:** In progress  
**Live acceptance:** Not verified  
**Dependency:** IAM-001 — Authentication and session management

## Implemented increment

The existing pure preference policy and frontend contract define academic, finance, service and system categories across in-app, email and push channels. The API provides:

- Authenticated self-service read and update routes under `/notifications/preferences/me`.
- Trusted tenant and subject identity derived exclusively from the active server context; clients cannot choose another subject or tenant.
- Tenant-owned MongoDB storage with strict JSON Schema validation and a unique tenant/subject index.
- Partial preference updates that preserve defaults and mandatory system in-app notices.
- Optimistic concurrency using canonical `expectedUpdatedAt` on updates.
- Transactional outbox event `communications.preferences.updated`; payload records changed category names, not preference content.
- An authenticated preferences panel integrated into the Notifications & Messaging workspace.
- **New partial increment — draft PR #1086:** recipient in-app preferences are read inside the notification-creation transaction. Optional in-app messages are suppressed when the recipient disabled that category, and a durable `communications.notification.suppressed` outbox event is recorded. Mandatory system in-app notices remain deliverable.
- Automated service and migration tests cover defaults, scope, validation, concurrency, immutable system channel, schema drift and now optional in-app suppression.

## Delivery capability boundary

- In-app delivery preferences are enforced at notification creation.
- Email and push preferences are stored, but email/push provider adapters, dispatch, delivery receipts, retries and dead-letter recovery are not yet operational. The UI now states this rather than implying those channels deliver.
- The suppression response explicitly tells the sender that no message was delivered when the recipient opted out of in-app and no external adapter is available.

## Remaining acceptance work

1. Complete PR #1086 exact-head CI and review; it remains a draft.
2. Implement native provider-independent email and push adapter contracts, provider configuration in MAC, consent/verified-address validation, dispatch idempotency, receipts, retry and dead-letter recovery.
3. Add end-to-end HTTP tenant-negative tests and replica-set transaction acceptance.
4. Add consent/version history, data export/erasure handling and privacy review for each delivery provider.
5. Verify permission policy seeding and audit/outbox consumer delivery in the deployed environment.

System/security notices remain available in the authenticated in-app inbox. Do not expose sensitive financial or academic content in untrusted push previews.

COM-005 remains partial until the full multi-channel delivery lifecycle and live acceptance gates pass.
