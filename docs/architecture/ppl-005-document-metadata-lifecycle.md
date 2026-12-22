# PPL-005 — People document metadata and lifecycle

## Scope

This increment provides a pure policy for metadata and lifecycle state only. It does not upload, store, scan, download, sign or verify the binary document.

## Metadata contract

A document is bound to a trusted tenant and subject. The client cannot provide tenant identity. The policy records a document type, opaque storage object identifier, allowlisted media type, bounded byte size, lowercase SHA-256 digest, issue/expiry timestamps, classification, access-policy label, retention-policy reference, uploader, creation time and reason.

Identity documents, employment contracts and professional licenses require restricted classification. Enrollment evidence, qualifications and award certificates require at least confidential classification. Public access policies are not defined.

## Lifecycle

New metadata is created in `quarantined`. A pure release transition requires a clean scan result and a reviewer different from the uploader, with timestamp and reason. A pure revocation transition requires an available document and attributable actor/time/reason; revoked is terminal.

These functions validate the service's asserted scan/approval inputs. They do not execute malware scanning, authorization, retention or storage operations. Those must be supplied by trusted infrastructure.

## Security and privacy boundaries

- Storage references are opaque IDs, not paths or URLs.
- The policy stores no binary bytes or public download URL.
- Metadata is immutable; lifecycle changes return new frozen values.
- The retention-policy ID is only a reference, not proof that retention is enforced.
- SHA-256 is an integrity checksum, not a digital signature or issuer authentication.
- Credential issuance and verification require separate issuer trust, signature and status workflows.

## Required acceptance

Implement encrypted object storage, signed upload/download, content scanning, trusted profile resolution, tenant-scoped MongoDB persistence and indexes, audit/outbox transactions, retention/legal holds, data-subject workflows, issuer-signed credential verification, user workspaces, replica-set concurrency tests and browser/accessibility acceptance.
