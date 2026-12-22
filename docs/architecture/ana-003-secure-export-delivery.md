# ANA-003 — Secure export and scheduled report delivery architecture

## Trust boundaries

A report definition is not a standing grant to export data. Each request and each scheduled execution must resolve current trusted tenant and subject identity, active report-definition version, permission scopes, record-level authorization, recipient eligibility, purpose and retention policy. The export path must use ANA-001 report adapters and COM-003 delivery orchestration; it must not query arbitrary collections or send raw email addresses directly.

## Implemented policy slice

`services/api/src/analytics/secure-export-policy.ts` currently provides:

- `createSecureExportRequestPlan`: creates an immutable metadata-only plan using trusted tenant/subject context, permitted report IDs and granted permission scopes; validates the active report snapshot, output format, purpose, opaque recipient references, retention, idempotency and optional schedule.
- Confidential or platform-aggregate reports require an independent, current approval reference whose approver differs from the requester.
- The plan sets bounded row/byte limits and explicit requirements for encryption, integrity digest, private artifact storage, formula-injection protection, active-content prohibition and privacy-minimized audit.
- `evaluateSecureExportExecution`: fails closed if tenant, requester, report/version, report lifecycle, current permission, recipient snapshot or required approval has changed.

The policy does not generate or store files. It does not contain report rows or recipient addresses.

## Required production topology

1. API resolves trusted identity, tenant, report definition and permissions through IAM-004/ANA-001.
2. An export job and outbox event are committed atomically in MongoDB.
3. A least-privilege worker revalidates the requester, report version, row-level access and recipients at execution time.
4. A bounded report adapter produces CSV/XLSX/PDF with formula injection and active content protections.
5. The artifact is encrypted with managed keys, stored privately, digested and associated with an explicit retention deadline.
6. COM-003 delivers through approved channels using short-lived revocable capabilities; delivery rechecks recipient authorization.
7. Expiry/deletion workers remove artifacts and record auditable outcomes. Legal holds require explicit audited exceptions.

## Production acceptance

- Replica-set integration tests prove job/outbox atomicity, optimistic concurrency, idempotency, retry safety and cancellation races.
- Permission/report-version/recipient revocation between scheduling and execution prevents generation or delivery.
- Cross-tenant, cross-role and row-level tests prove the requester cannot export inaccessible records or fields.
- Confidential exports require independent approval; self-approval and stale approvals are rejected.
- Artifact encryption, key separation, digest verification, short-lived grants, automatic deletion and legal-hold controls are verified.
- CSV/XLSX/PDF output is bounded and safe; formula injection, macros, active content and oversized exports are rejected or neutralized.
- Browser journeys cover request, approval/denial, scheduled execution, delivery, expiry and cancellation; WCAG 2.2 checks pass.

## Explicit non-claims

The current policy is not a working export product. No persistent job repository, migration, worker, object storage, KMS, COM-003 adapter, API route, frontend, actual report query execution or production acceptance is included.
