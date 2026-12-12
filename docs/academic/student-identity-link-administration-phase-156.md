# Student account-to-record identity-link administration — Phase 156

## Purpose

Institutional result release requires a verified active student account to be linked to each active student record in the course roster. Phase 154 implemented the release-time checks and the underlying create/revoke API, but the Gradebook did not provide a registrar-facing way to inspect or administer those account links. This phase connects that lifecycle to the Gradebook Roster workspace.

## API

- `GET /academic/gradebook/offerings/:courseOfferingId/student-account-links` requires `academic.records.student-identity.read`. It returns at most 200 active enrollments with their student-resource reference and account-link status.
- `POST /academic/gradebook/students/:studentResourceId/identity-links` requires `academic.records.student-identity.link`. It creates a link only when the target account has an active student membership in the same tenant and neither account nor student record is already actively linked.
- `POST /academic/gradebook/students/:studentResourceId/identity-links/revoke` requires `academic.records.student-identity.revoke` and a bounded revocation reason.

The status projection is bound to the selected course offering, tenant-scoped, bounded to the active roster, and written to the transactional outbox for audit. It distinguishes:

- `ACTIVE`: the account link and active student membership both resolve in this tenant.
- `INVALID`: an active link remains, but the account no longer has a valid active student membership; the link can be revoked.
- `UNLINKED`: the active student record exists but has no active account link.
- `STUDENT_RECORD_MISSING`: the enrollment has no student-resource reference; an upstream enrollment/identity workflow must establish that relationship first.

The API does not expose email addresses, names of identity-provider users, credentials, or tenant IDs. It returns only the opaque subject ID required for an authorized registrar to verify and revoke the association. All writes are server-authorized and transactional.

## Frontend

The Gradebook Roster tab can load the account-link status independently of roster and student-name permissions. For each eligible student record, authorized staff can link the exact identity-provider subject ID or revoke an existing/invalid link with a reason. The server independently verifies membership and uniqueness; the browser never decides whether a link is valid. Offering changes and roster refreshes clear stale link state. Responses are validated against the selected offering and exact target student/account.

## Verification boundary

The frontend contract tests reject duplicate enrollments, duplicate student/account associations, malformed statuses and unexpected personal-data fields. The replica-set HTTP test covers initial unlinked state, permission and tenant isolation, active status, suspended membership status, reasoned revocation and relinking. CI and security checks must pass on the exact PR head before merge.

This phase closes the registrar-facing identity-link administration gap only. It does not complete student admissions, enrollment provisioning, transcript issuance, appeals/resits, cross-offering GPA/CGPA, or the wider 91-module frontend.
