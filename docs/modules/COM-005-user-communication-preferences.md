# COM-005 — User communication preferences

**Programme status:** In progress  
**Live acceptance:** Not verified  
**Dependency:** IAM-001 — Authentication and session management

## Implemented increment

The existing pure preference policy and frontend contract define academic, finance, service and system categories across in-app, email and push channels. The new API increment adds:

- Authenticated self-service read and update routes under `/notifications/preferences/me`.
- Trusted tenant and subject identity derived exclusively from the active server context; clients cannot choose another subject or tenant.
- Tenant-owned MongoDB storage with strict JSON Schema validation and a unique tenant/subject index.
- Partial preference updates that preserve defaults and mandatory system in-app notices.
- Optimistic concurrency using canonical `expectedUpdatedAt` on updates.
- Transactional outbox event `communications.preferences.updated`; payload records changed category names, not preference content.
- Automated service and migration tests for defaults, scope, validation, concurrency, immutable system channel and schema drift.

## Remaining acceptance work

1. Mount a dedicated responsive preference workspace and connect it to the self-service API.
2. Integrate the preference decision into each actual notification dispatch adapter; this increment does not yet send email or push messages.
3. Add end-to-end HTTP tenant-negative tests and replica-set transaction acceptance.
4. Add consent/version history, data export/erasure handling and privacy review for each delivery provider.
5. Verify permission policy seeding and audit/outbox consumer delivery in the deployed environment.

System/security notices remain available in the authenticated in-app inbox. Email and push are optional channels and must respect provider consent, verified recipient identity and applicable legal requirements. Do not expose sensitive financial or academic content in untrusted push previews.

COM-005 remains partial until the workspace, dispatch integration and live acceptance gates pass.
