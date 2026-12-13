# Phase 174 — course catalogue and offering input integrity

**Status:** implementation submitted for automated verification.

## Delivered
- Adds typed payload builders for course create/edit and course-offering create/edit.
- Validates and normalizes course codes, titles, credits, descriptions and optional department references.
- Validates offering codes, organization/course/calendar references, term codes and optional capacity.
- Keeps offering edits from accepting client-side reassignment of course or academic term.
- Preserves expectedUpdatedAt optimistic-concurrency tokens on edits.
- Adds focused regression tests for invalid numeric values, malformed references, normalization and edit boundaries.

## Security and integrity boundary
Client validation is defense-in-depth only. Server-side tenant isolation, authorization, active course/term checks, organization ownership, lifecycle constraints and concurrency remain authoritative. No synthetic courses or offerings are created.

## Acceptance checks
- Invalid course and offering drafts are rejected before API mutation.
- Valid payloads are normalized consistently.
- Edit payloads preserve optimistic concurrency and do not permit reassignment through the edit form.
