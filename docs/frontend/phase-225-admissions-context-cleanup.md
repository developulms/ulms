# Phase 225 — Admissions tenant and session context cleanup

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Scope

Protect admissions reviewer and applicant workspaces when an authenticated user switches institutions or the session expires while the workspace remains mounted.

## Implementation

- Subscribe to `ulms:tenant-context-changed` and `ulms:session-expired`.
- Invalidate pending read and mutation generations before changing visible state.
- Clear programme options, intakes, reviewer queue records, applicant self-service records, selected application/review state, withdrawal snapshots and in-flight mutation state.
- On tenant replacement, reset view availability and reload all four admissions API projections under the new active tenant.
- On session expiry, clear protected records, reset availability and display a sign-in-again message.
- Remove both event listeners on unmount.

## Regression coverage

- Tenant switch clears all admissions tenant-scoped collections and selected records, invalidates mutations and triggers a reload.
- Session expiry clears protected state and prevents stale mutation results from being published.
- Both event listeners are removed during cleanup.

## Acceptance still required

- CI, full workspace typecheck/build and tests.
- Authenticated browser test across two real tenant memberships.
- Deployed cross-tenant denial test for intake, reviewer queue and applicant self-service APIs.
- Real OIDC expiry/re-authentication browser test.
- End-to-end accepted-applicant provisioning into canonical student identity and enrolment, including idempotency and duplicate-identity conflict handling.

This phase closes a frontend stale-data exposure gap; it does not claim full admissions lifecycle completion or live production acceptance.
