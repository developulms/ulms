# Frontend route-to-integration regression guard — Phase 190

## Purpose

Add an automated regression gate for the boundary between the ULMS application router and its specialized API-backed workspaces. The application has a large canonical navigation catalogue; a route can remain discoverable without its domain workflow being implemented. This check prevents an existing specialized workflow from silently falling back to the generic domain placeholder during future navigation refactors.

## Coverage added

The new Node test verifies that:

- Academic calendar policy, institutional resource registry, gradebook/assessment, course offering, curriculum, registrar enrolment, admissions, student released results and student self-enrolment workspaces are imported and mounted on their explicit application routes.
- Tenant-bound API workspaces receive the shared authenticated request client and a tenant-dependent React key so changing the active tenant resets component state.
- Academic term dependency editing remains scoped to the selected calendar and term.
- MAC demo data, MAC environment, MAD, authorization policy and platform audit consoles receive the current authenticated access token only.
- The generic DomainWorkspace remains a deliberate fallback after specialized route resolution, rather than replacing a dedicated API-backed component.

## Security and truthfulness boundary

This is a route-wiring regression test, not proof that every module is operational. It does not create APIs, permissions, tenant context, offline synchronization or business workflows. Server-side authorization and tenant enforcement remain authoritative. Generic domain destinations must continue to disclose missing APIs and avoid fabricated records or simulated transactions.

## Acceptance

Run the repository's complete CI workflow on the exact pull-request head, including documentation checks, lint, typecheck, unit tests, production build, PWA verification, API and replica-set integration tests, CodeQL, dependency review and repository governance. No module completion count changes from this regression guard.
