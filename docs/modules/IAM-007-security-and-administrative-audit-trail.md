# IAM-007 — Security and Administrative Audit Trail

**Programme:** ULMS 91-module catalogue  
**Workstream:** Identity and access management  
**Catalogue status:** In progress (partial policy foundation).  
**Dependencies:** PLT-001 tenant context and isolation  
**Implementation baseline:** Existing MAC audit read/export foundation in `services/api/src/platform-admin/platform-audit-read.*` and migration/index coverage. This module specification does not imply that the complete audit domain is implemented.

## Purpose

Provide a trustworthy, queryable, retention-governed and tamper-evident record of security-relevant and administrative activity across the ULMS ecosystem. The audit trail must support institutional accountability, incident investigation, privileged-operation review and regulatory evidence without becoming a secondary store of passwords, tokens, secrets or unnecessary personal data.

## Existing foundation observed

The development repository already contains a platform MAC audit read/export controller, service and repository; bounded date ranges and pagination; separate `audit.read` and `audit.export` grants; signed recent MFA step-up evaluation; transactional recording of read/export decisions; event integrity-hash verification; a cursor-index migration; unit tests; and a replica-set HTTP integration test.

These are valuable platform-admin read capabilities. They are not yet evidence of a complete ecosystem-wide audit trail. The current module catalogue still classifies IAM-007 as Planned.

## Scope

1. **Event taxonomy:** define versioned event types for authentication/session lifecycle, MFA, authorization decisions, privileged grants, tenant lifecycle, configuration/policy changes, secret-reference lifecycle, data access/export, academic/finance approvals, integrations/webhooks, device/offline actions and platform operations.
2. **Trusted event envelope:** capture immutable event ID, schema version, UTC occurrence time, actor type/subject, effective tenant/platform scope, action, resource/target, outcome, reason code, request/correlation/trace IDs, source service and policy/grant reference. Derive actor and tenant from trusted server context, never from untrusted request body fields.
3. **Durable write path:** provide a shared append-only writer with strict schema validation, bounded metadata, redaction and transactional integration with the business mutation or transactional outbox. Define behavior for events emitted by asynchronous workers and external providers.
4. **Integrity and immutability:** protect against update/delete and unauthorized insertion; verify event canonicalization; introduce a defensible chain/checkpoint or signed digest design with key rotation and independent verification. A plain unkeyed hash is corruption detection, not proof against a privileged database writer.
5. **Tenant isolation:** enforce tenant-scoped reads and exports for institutional actors; platform-wide reads require explicit platform grants, recent MFA step-up and reason capture. Prevent cross-tenant filtering, cursor and export side channels.
6. **Access and export:** separate read, search, export and integrity-verification permissions; bounded date windows and page sizes; opaque validated cursors; asynchronous large exports with expiry, encryption, access logging and secure deletion.
7. **Privacy and retention:** record only necessary metadata; redact credentials, authorization headers, secrets, payment credentials and sensitive payloads; apply documented retention/legal-hold policy, access review and subject-rights workflows without destroying legally retained evidence.
8. **Operational controls:** monitor write failures, queue age, integrity verification failures, retention jobs and export lifecycle. Audit-service failure behavior must be explicit per event criticality and must never silently discard mandatory security evidence.

## Required event coverage

- Authentication success/failure, session creation/refresh/revocation/expiry and account recovery.
- MFA enrollment, challenge, recovery, step-up success/failure and privileged-session changes.
- RBAC/ABAC grant, revoke, policy change and authorization denial for protected actions.
- Privileged-access request, approval, activation, expiry, revocation and break-glass.
- Tenant provisioning, suspension, reactivation, archival and cross-tenant administration.
- Configuration, feature flag, regional setting and security-policy changes.
- Secret-reference creation, access, rotation, revocation and provider credential lifecycle (never secret values).
- Academic record/grade changes, review, approval, publication, transcript issue and correction.
- Finance fee, ledger, payment, refund, waiver, reconciliation and export actions (never payment secrets).
- Integration credential changes, webhook acceptance/rejection/replay and outbound delivery failures.
- Device registration/revocation, offline synchronization, conflict resolution and sensitive local-data access.
- Audit read/export/integrity verification, retention execution and administrative access to audit infrastructure.

## Acceptance criteria

- [ ] Every event source uses a versioned, validated shared event envelope and trusted actor/tenant context.
- [ ] Tenant-scoped event writes and reads have positive and cross-tenant negative tests, including worker and integration paths.
- [ ] Critical business mutations and their mandatory audit evidence commit atomically or use a durable outbox with tested recovery; no silent evidence loss.
- [ ] Update/delete attempts are denied by application policy and database privileges; integrity verification detects tampering and missing/reordered events within the defined threat model.
- [ ] Platform audit access requires explicit permission, fresh signed MFA step-up, bounded queries and reason capture; tenant administrators cannot read platform-wide records.
- [ ] Audit read, export and verification actions are themselves recorded, including denied attempts.
- [ ] Sensitive values and payloads are redacted; tests prove tokens, passwords, secrets, payment credentials and unnecessary personal data never enter events.
- [ ] Retention, legal hold, export expiry, secure deletion and access review are documented and tested.
- [ ] API, worker, outbox, webhook and MongoDB operations preserve correlation IDs without trusting client-provided tenant claims.
- [ ] Unit, HTTP, migration, transaction/race, cross-tenant isolation, tamper-detection, restore and MongoDB replica-set tests pass on the exact candidate commit.
- [ ] MAC can administer audit policy and permissions; MAD can display audit pipeline health, integrity failures and export status without exposing event payloads to unauthorized operators.
- [ ] Documentation, OpenAPI contracts, operational runbooks and the 91-module catalogue agree on the delivered scope.

## Implementation sequence

1. Inventory all existing audit producers, event collections, migrations, indexes, permissions and tests; map each producer to the event taxonomy.
2. Extract a shared event envelope and append-only writer while preserving existing MAC audit read/export behavior.
3. Integrate identity, privileged access, tenant lifecycle, configuration and secret-reference events first.
4. Integrate academic, records, finance, communications, integrations, offline/device and operations producers through domain adapters.
5. Add tenant-aware query APIs, export lifecycle, integrity verification, retention/legal-hold and operational telemetry.
6. Run cross-tenant, failure-injection, transaction, replica-set and browser acceptance; update the module catalogue only when the full acceptance contract is satisfied.

## Security and implementation notes

- Do not use client-supplied actor IDs, tenant IDs, roles, permissions or timestamps as authoritative values.
- Do not store request bodies wholesale. Use an allowlisted metadata schema and explicit redaction.
- Do not confuse per-event SHA-256 checksums with a cryptographically authenticated, append-only audit chain.
- Do not allow audit retention jobs to bypass legal hold or create a silent gap in the event sequence.
- Audit exports must be least-privilege, bounded, encrypted at rest/in transit and independently logged.
- Keep institutional audit scope distinct from platform-wide MAC scope; a platform operator does not automatically gain access to tenant academic or finance payloads.

## Research alignment

Use NIST CSF 2.0 for governance and incident evidence mapping, OWASP ASVS 5.0 for application verification, NIST SP 800-207 for request-level trust decisions and GDPR principles for purpose limitation, minimisation, storage limitation and accountability. References: https://www.nist.gov/publications/nist-cybersecurity-framework-csf-20 ; https://asvs.owasp.org/ ; https://csrc.nist.gov/pubs/sp/800/207/final ; https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en .

**Status:** acceptance contract created; implementation remains Planned until the criteria above are met and verified.


## Implementation increment — 2026-12-21

The API now has a pure versioned audit-event envelope policy at `services/api/src/platform-admin/platform-audit-event-policy.ts`. It validates trusted actor and tenant identifiers, action/outcome/resource, correlation, reason codes, bounded metadata and sensitive-field exclusions. It computes a deterministic SHA-256 digest and provides integrity verification for accidental or unauthorized mutation of the envelope.

This digest is a corruption/tamper signal, not cryptographic proof against an attacker who can rewrite both data and digest. Production-grade tamper evidence requires a keyed or externally anchored chain, protected key lifecycle, and write-once storage. No shared transactional writer or complete event producer coverage is claimed yet.

**Remaining:** integrate a shared writer into all security/domain producers; add transaction/session-aware append and indexes; enforce tenant-scoped read/search/export; add hash chaining or KMS/HMAC anchoring; retention/legal hold and archive; MAC/MAD visibility; and replica-set acceptance tests.
