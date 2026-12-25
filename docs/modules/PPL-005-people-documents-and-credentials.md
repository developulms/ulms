# PPL-005 — People documents and credentials

**Module ID:** PPL-005  
**Workstream:** Student, staff and faculty  
**Dependencies:** PPL-001 (student profile management), PPL-002 (staff/faculty profiles and responsibilities)  
**Catalogue status:** In progress — tenant-bound document metadata, quarantine, independent release and revocation policy foundation implemented; storage, credential issuance and user workflows remain outstanding.

## Purpose

Govern personal documents and institutional/third-party credentials associated with students, staff and faculty. Keep binary storage, metadata, access authorization, retention and credential authenticity as separate but connected concerns.

## Implemented foundation

- `services/api/src/people/person-document-policy.ts` creates immutable metadata with a trusted tenant ID injected separately from client payload.
- Strict descriptor-based validation creates a null-prototype snapshot of own enumerable data properties, rejecting unknown fields, custom prototypes, accessors, symbols and non-enumerable properties. Draft PR #1147 additionally rejects Proxy objects before reflection, preventing both getter and descriptor traps from spoofing creation, release, revocation or persisted lifecycle metadata.
- Metadata captures subject, document type, opaque storage reference, allowlisted media type, bounded size, SHA-256 checksum, issue/expiry times, classification, access policy, retention-policy reference, uploader, creation time and reason.
- Sensitive document types have minimum classification requirements. Public visibility is not an allowed access policy.
- New records begin in `quarantined` state.
- Release requires a clean scan result, a distinct reviewer (not the uploader), timestamp and reason.
- Revocation is tenant-bound, attributable and terminal in this policy.
- Regression tests cover tenant boundary, strict shape, storage references, media/size/checksum constraints, dates, classification, release separation-of-duties and revocation.

## Explicitly outstanding

This is a pure metadata/lifecycle policy. It does not provide:
- encrypted object storage, signed upload/download URLs, malware scanning, content disarm, DLP or file processing;
- trusted subject/profile reference resolution or authenticated RBAC/ABAC APIs;
- durable MongoDB metadata, strict validators, unique indexes, migrations, retention jobs or legal holds;
- transactional audit/outbox, immutable document version history or cross-service event consumers;
- retention-policy evaluation, privacy notices, consent/legal-basis recording, data-subject access/export/erasure workflows;
- credential issuance, issuer authentication, digital signatures, verifiable-credential exchange, status registry or external verification;
- student/staff/registrar workspaces, accessible document preview/download or browser acceptance;
- replica-set integration tests for concurrent release/revocation, tenant isolation and atomic audit.

## Core invariants

1. Tenant identity is trusted server context; never accept tenant scope from the client document payload.
2. Store metadata and opaque object references separately from binary content. Never persist public URLs or file paths as storage identifiers.
3. New uploads remain quarantined until malware scanning and independent review succeed.
4. Classification and access policy are explicit. No document is publicly accessible by default.
5. Every release/revocation records actor, timestamp and reason; revoked state is terminal.
6. Retention is referenced by a governed policy ID, but actual enforcement must be implemented by the retention service.
7. A checksum detects content changes; it is not issuer authentication, a digital signature or proof that a document is genuine.
8. Credential authenticity requires trusted issuer verification and signed evidence; metadata presence alone must never imply credential validity.
9. Binary storage, metadata, audit and outbox operations must be tenant-scoped and committed atomically where they form one business operation.
10. Privacy classification, lawful purpose, access, retention, export and deletion must be evaluated before enabling document workflows.

## Required next delivery

Integrate trusted PPL-001/PPL-002 subject resolution, encrypted object storage and signed upload/download flows, malware scanning and independent approval, MongoDB persistence with tenant-scoped indexes, retention/legal-hold controls, transactional audit/outbox, credential issuer verification/signature/status, and complete student/staff/registrar workspaces. Add replica-set concurrency and browser/accessibility acceptance.
