# PPL-001 — Student profile management

## Implemented increment

Adds a pure, storage-agnostic policy for the minimum student profile contract. It validates stable student-record and institutional identifiers, bounded legal/preferred names, an explicit lifecycle status, a UTC effective timestamp and a positive optimistic revision. The returned schema-versioned profile is immutable.

The policy rejects unknown fields and fields owned by tenant context, authentication or authorization (including tenant/user/subject identifiers, roles, permissions and credentials). Tenant identity and the authenticated account-to-student link must be resolved by trusted server-side services, not accepted from this payload.

## Acceptance still outstanding

- Tenant-scoped MongoDB Native persistence, strict schema validator and unique tenant/institutional-ID indexes.
- Trusted IAM-006 identity linking and authorization checks for student self-service and authorized staff.
- Consent, data minimization, retention, correction and disclosure workflows under institutional policy.
- Audited profile lifecycle transitions and transactional outbox integration.
- Responsive student and registrar profile workspaces with accessible browser E2E.
- Replica-set HTTP integration tests for tenant isolation, duplicate identifiers and concurrent profile revisions.

PPL-001 remains **In progress**, not complete. This increment is a domain validation policy only; it does not persist student records, verify identity, authorize access or define legal retention rules.
