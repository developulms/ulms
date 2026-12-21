# LRN-002 — Learning content management

**Status:** In progress — deterministic content metadata and lifecycle policy foundation only.

## Implemented foundation

- Creates immutable versioned content metadata for documents, video, files and external links.
- Validates content identifiers, course offering identifiers, version numbers, title/description bounds and UTC timestamps.
- Requires uploaded-file MIME allow-lists, bounded byte sizes and SHA-256 checksums.
- Restricts external resources to HTTPS URLs without embedded credentials or fragments; rejects local hostnames.
- Models enrolled-learner versus course-staff audience metadata.
- Enforces draft → published → archived transitions with explicit publish/archive permissions and a reason for archival.
- Records actor and timestamp attribution for publication and archival.
- Adds focused tests for valid content, unsafe URLs, invalid metadata, permissions, lifecycle transitions and timestamp ordering.

## Not yet implemented

- Authenticated API endpoints and trusted tenant/role context integration.
- Durable tenant-scoped content metadata persistence and migration/index definitions.
- Object storage adapter, malware scanning, MIME sniffing and checksum verification at upload/download boundaries.
- Content access enforcement against current course enrolments and staff assignments.
- Version supersession, draft editing workflow, retention/legal hold and deletion governance.
- Localization, accessibility metadata, captions/transcripts and content rendering.
- Learning workspace UI for upload, version history, publishing and archive management.
- Audit/outbox events, integration tests, replica-set acceptance, load testing and browser accessibility acceptance.

## Security boundary

This policy validates metadata and transitions only. It does not authenticate actors, establish tenant context, verify object-store contents, fetch external URLs or enforce audience access. Callers must obtain permissions from trusted authorization, use tenant-scoped repositories and emit audit/outbox records transactionally. A URL allow-list check is not a substitute for safe outbound request controls.

## Acceptance gate

LRN-002 remains in progress until upload/download processing, durable tenant-scoped version records, current audience authorization, complete API/UI workflows, audit/outbox evidence, replica-set integration, security and accessibility testing pass.
