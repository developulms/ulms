# Phase 228 — Registrar enrolment context lifecycle

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Changes

- Invalidate pending student, offering and enrolment reads and all pending registration/withdrawal mutations on tenant replacement or session expiry.
- Clear student, offering and enrolment projections, selected student/offering IDs, loaded-offering identity, search and withdrawal dialog state.
- Reload student and active-offering choices after institution replacement.
- Mark protected datasets unavailable and require sign-in after session expiry.
- Remove lifecycle listeners and invalidate outstanding work on unmount.
- Add focused regression coverage for both transitions.

## Acceptance still required

- Exact-head CI, workspace typecheck/build, full tests, CodeQL, dependency review and governance.
- Browser acceptance switching institutions during registration and withdrawal.
- Live OIDC expiry/re-authentication and multi-tab context replacement.
- Deployed cross-tenant denial for student lists, offerings and enrolment registers.
- Validate prerequisite, capacity, fee-hold, timetable-conflict, waitlist and audit enforcement at the authoritative service layer.

This phase does not claim the complete enrolment lifecycle or production readiness.
