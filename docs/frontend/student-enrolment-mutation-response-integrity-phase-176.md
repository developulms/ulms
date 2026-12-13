# Student enrolment mutation response integrity — phase 176

## Scope

This phase records the frontend contract hardening delivered in PR #402 for the student self-service course registration and withdrawal workflows.

## Operational behaviour

- Registration accepts a successful mutation only when the returned value is a valid student-enrolment projection, has `active` status, and identifies the exact course offering requested.
- Withdrawal accepts a successful mutation only when the returned value is a valid student-enrolment projection, has `archived` status, and identifies the exact enrolment requested.
- The frontend rejects malformed identifiers, invalid timestamps, unsupported projection properties and unexpected/private fields.
- A response-contract mismatch is surfaced as an error; the UI does not report the mutation as complete based only on HTTP success or a subsequent list refresh.
- The existing list refresh remains a separate reconciliation step after the authoritative mutation response has passed validation.

## Verification

Regression coverage is provided by:

- `apps/web/src/student-enrollment-contract.mjs`
- `apps/web/src/student-enrollment-contract.d.mts`
- `apps/web/src/student-course-registration-workspace.test.mjs`

The exact PR #402 head passed CodeQL, dependency review, repository governance, TypeScript/JavaScript analysis, and workspace install, typecheck and build checks before merge.

## Capability boundary

This phase hardens the already-integrated student self-registration and withdrawal workflows. It does not claim that learning content delivery, assessment submission/feedback, transcript issuance, finance, library, communications, or the complete 91-module catalogue are operational. Those capabilities require their own verified API integrations, authorization and tenant-isolation checks, end-to-end coverage, and documentation.

## Status

Delivered and merged in PR #402. This is a focused integrity increment, not completion of the student lifecycle module or the whole ULMS frontend.
