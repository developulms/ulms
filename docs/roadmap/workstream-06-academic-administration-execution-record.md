# ULMS Workstream 06 — Academic Administration execution record

**Scope:** Organization hierarchy, calendars/terms/policies, programme/curriculum versions, course catalogue, offerings, cohorts, enrolment, timetable and attendance dependencies.

## Existing implementation in this repository

- Tenant-scoped organization hierarchy and institutional-resource registry with lifecycle validation and audit evidence.
- Academic calendar and term management, versioned calendar policies, retirement/cancellation and revision restore flows.
- Academic term dependency registry for timetable, course offerings, enrolment, attendance, assessment and finance.
- Programme/curriculum versioning with controlled draft, publish and retirement lifecycle.
- Course catalogue and course-offering lifecycle with academic calendar and organization references.
- Registrar enrolment and learner self-registration with student identity and active-offering checks.
- Contract-validated frontend workspaces, accessible loading/error/unavailable states, mutation response integrity, stale-response guards and tenant/session invalidation.
- MongoDB migrations and indexes for academic calendars, organizations, curricula, offerings, active-enrolment uniqueness and dependency guards; service/integration tests cover concurrency and tenant boundaries.

## Remaining acceptance gates

Workstream 06 remains **IN PROGRESS** until:

1. Verify complete academic calendar, organization, curriculum, course/offering and enrolment browser journeys for registrar, faculty and learner personas.
2. Verify all mutations against real tenant ABAC policy rules, tenant-scoped resource ownership, audit provenance and outbox delivery.
3. Verify MongoDB replica-set transaction rollback, calendar/policy revision races, offering capacity races, duplicate enrolment and term-dependency lifecycle conflicts.
4. Complete timetable, room allocation and attendance session operations and connect them to the term dependency lifecycle.
5. Verify accessibility and live authenticated tenant deployment; update the 91-module live-acceptance register with exact evidence.

The original repository's corresponding frontend workspaces were merged in [PR #276](https://github.com/helloinnovators4/ulms/pull/276), merge commit `de03cd9bbbae3d05ea0862bb64730baaff9dee0b`. Exact PR head `d104d5c602045a523a7b4f01c6adfdbfe4b294e1` passed 464 API tests, 111 frontend tests across 18 files, API/web builds, lazy-loaded production Vite build, PWA verification, 8/8 three-member MongoDB replica-set transaction tests, dependency audit and canonical-register governance. Its `apps/api` backend and MongoDB schema still require a separately verified parity increment.
