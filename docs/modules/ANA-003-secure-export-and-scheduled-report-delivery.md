# ANA-003 — Secure export and scheduled report delivery

**Status:** In progress on this proposal branch; not merged or accepted. A pure export-request policy and execution-time reauthorization decision are implemented and tested. No export job persistence, artifact storage, delivery integration or frontend workflow is yet wired.

## Purpose and dependency boundary

Deliver report exports and scheduled report delivery from approved ANA-001 report definitions, using COM-003 delivery channels. The export path must preserve the report's tenant scope, record-level authorization, field visibility, cohort thresholds and source provenance. A report definition is not a standing grant to export data.

**Dependencies**
- **ANA-001 — Institutional reporting framework:** versioned report definition, permitted dimensions/fields, row limits, filters, cohort thresholds and visibility rules.
- **COM-003 — Delivery orchestration:** approved delivery channels, retry/idempotency, recipient resolution, templates and durable delivery status.

Do not bypass either dependency with an ad-hoc export endpoint or a scheduler that directly queries collections.

## Proposed bounded lifecycle

1. **Request:** authenticate the requester; resolve trusted tenant and subject context; identify the immutable report-definition version and requested output format.
2. **Authorize:** re-evaluate current report permission, tenant membership, record-level access, field allowlist, purpose and cohort/inference thresholds. Reject stale or retired report definitions.
3. **Plan:** apply row, time-window, size, concurrency and schedule limits. Resolve recipients through tenant-governed identities or an explicitly approved external-recipient policy.
4. **Execute:** create an idempotent export job; use a worker identity with least privilege; read through approved report adapters; capture source/report version and generation timestamps.
5. **Protect:** encrypt the artifact using managed keys; compute an integrity digest; prevent formula injection in CSV and active content/macros in spreadsheet formats; never put bearer tokens or personal data in a URL.
6. **Deliver:** dispatch through COM-003 using a short-lived authenticated download capability or an approved secure channel. Re-check recipient authorization and expiry at delivery time.
7. **Retain/delete:** apply explicit artifact retention and automatic deletion; support cancellation, legal hold and deletion audit where applicable.
8. **Audit:** record requester, tenant, report/version, purpose, output format, row/size counts, recipient reference, outcome, artifact digest and retention policy. Do not log report rows, secrets, full recipient addresses or sensitive filter values.

## State model and data ownership

Recommended states: `requested`, `authorized`, `queued`, `running`, `generated`, `delivering`, `delivered`, `failed`, `cancelled`, `expired`, `deleted`.

A durable export-job record should carry:
- tenant ID and stable job ID;
- requester subject and purpose/reference;
- report ID and immutable report-definition version;
- requested format, bounded filters and schedule definition;
- idempotency key and retry/attempt metadata;
- recipient references, not unprotected arbitrary addresses;
- status/version, timestamps and failure classification;
- artifact storage reference, encryption-key reference, digest, byte/row counts and retention deadline;
- audit/outbox correlation identifiers.

Artifact bytes belong in controlled object storage or a governed file service, not in unbounded MongoDB documents. MongoDB stores metadata and lifecycle state. Use a transactional outbox for job creation/delivery events and idempotent consumers for worker retries.

## Security and privacy requirements

- Enforce tenant and row-level authorization at export generation, not merely when the report is configured.
- Re-authorize scheduled exports on every run; a schedule must not preserve a revoked user's former privileges.
- Enforce field allowlists, data classification, cohort suppression and purpose limitation at query time.
- Use tenant-bound storage prefixes/keys and managed encryption keys; rotate keys and restrict decryption to the worker/delivery service.
- Use short-lived, revocable download grants; never publish public object URLs.
- Limit recipients, formats, rows, bytes, schedule frequency, concurrent jobs and retry windows.
- Apply retention/deletion policies and evidence the deletion outcome; support legal holds as explicit audited exceptions.
- Protect CSV/XLSX outputs against spreadsheet formula injection and disable macros/active content.
- Keep logs privacy-minimized; aggregate operational metrics without exporting report content.

## Acceptance gates

1. Cross-tenant and cross-role tests prove that a report cannot export rows or fields the requester cannot read.
2. Permission, membership, report-version or recipient revocation between scheduling and execution prevents delivery.
3. Duplicate requests and worker retries produce one logical job and one auditable delivery outcome.
4. Failed, cancelled, expired and deleted jobs have deterministic state transitions and immutable audit evidence.
5. Artifact encryption, key separation, digest verification, short-lived download grants and automatic retention/deletion are tested.
6. CSV/XLSX/PDF generation is bounded and output-safe; formula injection and oversized exports are rejected or neutralized.
7. MongoDB replica-set tests prove transactional job/outbox creation, optimistic concurrency and retry safety.
8. Browser journeys cover request, approval/denial, scheduled execution, delivery, expiry and cancellation.
9. WCAG 2.2 accessibility checks cover the report/export controls and status feedback.

## Implemented first policy slice

- Binds report snapshots to trusted tenant and requester context; requires the report ID to be permitted and every report permission scope to be present in trusted granted permissions.
- Allows only CSV, XLSX and PDF when the server-side format policy permits them; bounds purpose, recipients, rows, bytes, retention, schedule horizon and idempotency.
- Accepts only opaque tenant-governed recipient references, never arbitrary email addresses or public object URLs.
- Requires independent, current approval for confidential-column and platform-aggregate exports; the requester cannot approve their own export.
- Re-evaluates tenant, requester, report version/lifecycle, permission and recipient snapshot at execution time and fails closed if any changes.
- Marks encryption, integrity digest, private artifact storage, formula-injection protection, active-content prohibition and privacy-minimized audit as mandatory execution controls.

## Not yet implemented

- No report query adapter, row-level data execution, export job collection, MongoDB migration/index, transactional outbox, worker, artifact object storage, KMS integration, download grant, COM-003 delivery adapter, cancellation/expiry/deletion service, REST API or React workspace is implemented.
- The policy's trusted tenant, permission, recipient and approval context must be supplied by production IAM-004, ANA-001 and COM-003 services; the policy itself does not authenticate, authorize records or deliver files.
- Replica-set transaction/retry tests, artifact encryption/digest verification, CSV/XLSX/PDF generation and security scanning, retention deletion proof, browser accessibility and end-to-end acceptance remain open.

## Implementation sequence

1. Complete ANA-001 execution adapters and COM-003 recipient/delivery contracts.
2. Add pure export authorization/format/recipient/retention policy and negative tests.
3. Add tenant-scoped export-job repository, indexes, schema validation and migrations.
4. Add transactional outbox and worker execution with idempotent quota/size controls.
5. Add encrypted artifact storage, delivery grants, expiry and deletion worker.
6. Add authenticated API and accessible report/export/schedule workspace.
7. Complete replica-set, browser, security and retention acceptance.

## Research references

- GDPR principles: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en
- 1EdTech Edu-API: https://www.1edtech.org/standards/edu-api
- 1EdTech CLR: https://www.1edtech.org/standards/clr
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/
