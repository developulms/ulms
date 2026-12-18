# Phase 231 — Admissions provisioning response identity integrity

**Status:** Implemented and merged; exact-head CI and post-merge mainline checks verified.

## Evidence

- Pull request: [#633](https://github.com/developulms/ulms/pull/633)
- Merge commit: `d479770f403d85e2fb1f9f782e6e0cf74c287da4`
- Parent baseline: `7dfa6eacfa1d7cbfaf898d7418764fad5d640569`
- Mainline verification: ULMS continuous integration, CodeQL and repository governance completed successfully on the merge commit.

## Defect closed

The admissions reviewer provisioning flow must not accept a student-resource identifier that is empty or consists only of whitespace. A malformed successful-looking response could otherwise be treated as a provisioned student even though the UI has no usable authoritative resource identity.

## Change delivered

- Rejects empty and whitespace-only student resource identifiers at the frontend response-validation boundary.
- Requires the validated student resource identifier to match the resource represented by the provisioning response.
- Adds regression assertions for non-empty identifier validation and response identity matching.
- Keeps the server authoritative: the frontend does not create identity-provider accounts, grant tenant memberships or roles, or create course enrolments.

## Lifecycle boundary that remains open

This correction hardens the response contract for the existing accepted-applicant student-record/identity-link provisioning slice. It does **not** complete the admissions-to-active-student lifecycle.

Still required before ACA-006 can be accepted end to end:

1. Verified identity-provider account creation or secure account linking.
2. Authorized, auditable tenant membership and student-role provisioning.
3. Idempotent reconciliation across identity-provider failures and duplicate/retried events.
4. Subsequent student programme/term eligibility and course enrolment.
5. Authenticated browser/API acceptance across reviewer, student, tenant and worker identities, including denial and cross-tenant tests.

The interface must continue to distinguish accepted, student-record provisioned, identity linked, membership active and enrolled states. No frontend success state may imply a later stage without an authoritative server response.

## Verification boundary

The merge-commit CI, CodeQL and governance runs passed. This is repository verification of the bounded response-integrity change; it is not evidence of a live authenticated production deployment or completion of the full admissions lifecycle.
