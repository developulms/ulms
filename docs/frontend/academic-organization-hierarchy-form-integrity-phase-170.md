# Phase 170 — academic organization hierarchy form integrity

**Status:** implementation committed to `frontend/organization-hierarchy-form-integrity`; awaiting CI and review.

## Delivered

- Adds typed, pure client-side normalization for academic organization creation.
- Trims and bounds organization names (2–120 characters).
- Normalizes organization codes to uppercase and validates the supported 2–32 character format.
- Restricts types to campus, faculty, school and department.
- Requires campuses to be roots; faculties and schools to have an active campus parent; departments to have an active faculty or school parent.
- Rejects missing, archived, malformed and wrong-type parents.
- Prevents duplicate active sibling codes before API submission.
- Validates edited organization names before PATCH and retains the server-issued `expectedUpdatedAt` optimistic-concurrency value.
- Adds unit and integration-regression coverage for valid payloads, parent topology, duplicate codes and invalid inputs.

## Security and integrity boundary

This validation improves form correctness and usability; it does not replace server-side authorization, tenant isolation, hierarchy validation, uniqueness enforcement or concurrency checks. The server remains authoritative. No organization records are fabricated or seeded by this frontend work.

## Acceptance checks

- Unit tests cover campus, faculty, school and department parent rules.
- Invalid input is rejected before the create/update request is sent.
- Valid payloads contain only `code`, `name`, `type` and `parentId`.
- Existing hierarchy browsing, archived/restore lifecycle and subtree reparenting behavior remain unchanged.
