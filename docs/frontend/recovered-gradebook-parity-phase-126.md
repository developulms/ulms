# Recovered Gradebook frontend parity audit — Phase 126

## Purpose

This audit compares the recovered `helloinnovators4/ulms` Gradebook frontend with the current `developulms/ulms` application. It records capabilities that must not be lost during repository reconciliation and distinguishes frontend source from verified backend functionality.

## Current development repository: verified API surface

The current API controller at `services/api/src/academic/gradebook.controller.ts` exposes:

- `GET /academic/gradebook/offerings`
- `GET /academic/gradebook/offerings/:courseOfferingId/assessments`
- `GET /academic/gradebook/offerings/:courseOfferingId/enrollments`
- `GET /academic/gradebook/offerings/:courseOfferingId/enrollment-identities`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/open`

Phase 127 adds the trusted active-enrollment roster read under `academic.gradebook.roster.read`. Phase 128 adds explicit same-tenant enrollment-to-student links and a minimal identity projection under the separate `academic.gradebook.identity.read` permission. Both reads are bounded and audited transactionally; stale identity links fail closed. The frontend can load membership and identity independently. Score entry remains pending; moderation, grading schemes and results remain API pending.

## Recovered original frontend capabilities to preserve

The recovered original `apps/web/src/GradebookWorkspace.tsx` contains a substantially broader user journey and contract validation for:

1. Assessment register and lifecycle.
2. Course enrolment roster and verified student identity projection.
3. Per-enrolment draft score entry.
4. Assessment submission for independent moderation and approval/rejection.
5. Versioned grading schemes with draft/active/retired lifecycle.
6. Weighted course-result calculation.
7. Immutable result snapshots with source hashes.
8. Institutional result release, supersede and revoke decisions with reasons and idempotency keys.
9. Immutable release-event history with integrity hashes and cursor pagination.
10. Student academic-history and released-result-history views.
11. Tenant/offering scope-change protection and response-shape validation.

The recovered component references additional routes, including:

- `GET /academic/gradebook/offerings/:id/enrollments`
- `GET /academic/gradebook/offerings/:id/student-identities`
- `PUT /academic/gradebook/offerings/:id/assessments/:assessmentId/enrollments/:enrollmentId/score`
- `POST /academic/gradebook/offerings/:id/assessments/:assessmentId/submit`
- Moderation decision routes
- Grading-scheme list/create/activate/retire routes
- Weighted results and immutable snapshot routes
- Institutional released-result state, release-decision and release-history routes
- Student result-history and released-result-history routes

These route references document intended frontend/backend contracts only. The current development API controller does not expose them. A frontend request to those routes would fail; they must not be presented as operational or enabled against fabricated data.

## Reconciliation decision

- Keep the current authenticated, tenant-context-aware Gradebook implementation as the working baseline.
- Preserve the recovered workflow scope above as required parity, not as evidence of completion.
- Implement and test the missing backend contracts with tenant isolation, authorization, independent moderation, transactional outbox, immutable result/release evidence and replica-set acceptance before enabling each corresponding frontend action.
- Then restore/adapt the recovered UI flows to the current shared API client, design system, navigation, accessibility and state-isolation patterns. Do not copy its older session/tenant handling blindly.
- Add component tests for every restored workflow and contract tests for malformed, cross-tenant, stale, duplicate and unauthorized responses.
- Keep Gradebook and related module statuses in progress until end-to-end acceptance passes.

## Status

Phase 127 adds a trusted enrollment-roster read and connects the roster tab only. It does not complete identity projection, score entry, moderation, grading, results or the Gradebook module. Canonical 91-module completion counts remain unchanged.
