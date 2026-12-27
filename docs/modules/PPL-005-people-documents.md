# PPL-005 — People documents and credentials

**Status:** In progress — metadata validation policy only. This is not a document storage or upload implementation.

## Delivered metadata policy
`services/api/src/people/people-document-policy.ts` defines supported document categories (identity, qualification, employment, professional credential and other), restrictive access scopes, an allowlist of PDF/JPEG/PNG media types, bounded size (25 MiB), safe filename validation, opaque storage keys, SHA-256 integrity digest validation and explicit retention policy/timestamp metadata. Returned metadata is immutable and schema-versioned.

The policy now snapshots only exact own enumerable data properties before reading fields. It rejects accessors without executing getters, symbols, hidden/extra fields, inherited/custom prototypes and Proxy objects before reflection. Regression tests cover getter non-execution, hostile Proxy traps, unexpected object shapes and mutation of caller-owned data after invocation.

The policy deliberately does not upload files, scan content, grant access, decide legal retention periods, or delete objects. Those responsibilities must be implemented by trusted adapters and lifecycle services.

## Required completion work
1. Add a dedicated tenant-owned people-document collection and versioned MongoDB validators/indexes.
2. Implement upload/download through approved object storage, never client-supplied arbitrary URLs or filesystem paths.
3. Enforce trusted tenant context, subject ownership and authorized-office access on every operation.
4. Scan uploads for malware and verify media type from file content, not filename or client headers.
5. Store immutable object versions and verify the SHA-256 digest after upload/download.
6. Implement retention policy evaluation, legal holds, review/renewal, audited deletion and recovery controls. Retention periods must come from approved institutional policy, not hard-coded defaults.
7. Emit audit and transactional outbox events for upload, access, version, hold and deletion actions.
8. Build responsive student/staff document workspaces with status, expiry, verification and access history.
9. Add replica-set HTTP acceptance for cross-tenant denial, unauthorized reads, object-key tampering, retention/legal-hold behavior and transaction rollback.

## Security invariants
- Metadata and object references are tenant-owned; tenant scope derives from trusted server context.
- Storage object keys are opaque identifiers, never user-controlled paths.
- No public access scope is supported by this initial policy.
- Uploads must be scanned and content-sniffed before becoming available.
- Hashes provide integrity verification, not authenticity or malware safety.
- Retention dates are metadata inputs governed by approved policy; the policy helper does not establish legal compliance.
- Raw file bytes and credentials must never be written to logs or audit payloads.

## Acceptance checklist
- [ ] MongoDB schema, indexes and tenant isolation tests pass.
- [ ] Upload pipeline scans and validates content.
- [ ] Download authorization is enforced per subject and office permission.
- [ ] Immutable object versions and digest verification pass.
- [ ] Retention, legal hold and deletion workflows are auditable and race-safe.
- [ ] Audit/outbox events commit with lifecycle transitions.
- [ ] Responsive workspaces use the authorized APIs.
- [ ] OpenAPI, runbooks and module catalogue are synchronized.
