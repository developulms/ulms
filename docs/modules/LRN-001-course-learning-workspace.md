# LRN-001 — Course learning workspace

**Programme status:** In progress on this proposal branch; not merged or accepted.  
**Dependencies:** ACA-005 class/cohort/section management; IAM-003 role-based access control.

## Purpose

Provide a coherent authenticated course-space entry point for learners and instructors. Course spaces are tenant-bound projections of authoritative academic course, course-offering, enrollment and teaching-assignment records; they must not create a second source of truth for academic identity or enrolment.

## Existing policy foundation

The repository already contains a deterministic, fail-closed course-workspace capability evaluator. It requires matching trusted tenant identity across subject membership, course and course offering; active membership, active offering and published course; confirmed active enrolment for learner capabilities; confirmed instructor assignment for teaching capabilities; and explicit course-management permission for administration. It separates learner submission from staff assignment-management and submission-review capabilities and rejects malformed, duplicate or unsupported context.

This policy is not middleware or a complete course workspace. Callers must derive subject and tenant from verified server-side identity, resolve membership/enrolment/instructor/course/offering through tenant-scoped repositories, evaluate capabilities for each request and enforce the result at API boundaries.

## Implemented in this increment

- `GET /learning/courses/me` resolves the current trusted tenant context, requires an active student membership and exactly one valid active student identity link, and checks the established `learning.assignment.self.read` entitlement.
- Active enrolments are resolved from the tenant resource registry. Foreign-tenant, malformed or duplicate enrolment references are not treated as valid course access.
- Course offerings are resolved from the academic offering collection and restricted to active, closed or completed states. Course records are separately resolved and tenant-matched.
- The API returns a bounded, typed course-space projection with course/offering identifiers, titles, codes, credits, term, organization and statuses. It does not expose internal tenant fields.
- The Learning workspace loads and validates the course-space list, renders course cards, and filters student assignments by the selected course offering. Stale requests are invalidated across tenant changes and session expiry.
- API service tests cover tenant-bound student membership/identity, explicit authorization, foreign-tenant enrolments, missing or mismatched course records, duplicate enrolments and empty results. Frontend contract tests reject malformed, unexpected, empty-identifier, oversized and invalid-status payloads.

## Architecture and invariants

1. The authenticated principal and tenant context are authoritative; caller-provided tenant IDs are never accepted.
2. Student access is derived from the active tenant membership plus exactly one active identity link, not from a client-supplied student ID.
3. Enrolment, offering and course records must resolve within the same tenant.
4. Course spaces are a read model. Academic course/offering/enrolment services remain authoritative.
5. The endpoint is bounded to 200 items and executes its multi-collection read in the MongoDB transaction boundary.
6. The existing student assignment self-read entitlement is reused; this increment does not invent a permission that would require separate role seeding.
7. Unavailable or unauthorized data must not be presented as a verified empty course list.

## Not yet implemented / acceptance gaps

- Instructor-facing course home and role-specific instructor roster/course-management views.
- Learning content authoring, modules, lessons, resources, versioning, publication and file delivery/scanning.
- Course announcements, discussions, attendance, learning activities and learner progress.
- Assessment, gradebook and results integration from the course-space view.
- Timetable/calendar synchronization and academic-term lifecycle integration.
- LTI 1.3 tool launch, QTI assessment interchange, Caliper activity events, Edu-API exchange and Common Cartridge import/export.
- Durable course content storage, upload scanning, access-controlled object delivery and retention.
- Replica-set HTTP integration tests for tenant isolation, concurrent enrolment/offering changes and transaction behavior.
- Browser end-to-end tests, mobile/responsive review, screen-reader/keyboard testing and WCAG 2.2 evaluation.
- Full module runbooks, operational telemetry and acceptance evidence.

## Acceptance criteria

- [ ] Student course-space access requires a trusted principal, active tenant membership, exactly one active student identity link and the existing student self-read permission.
- [ ] No course from another tenant can be returned through foreign enrolment, offering or course references.
- [ ] Every returned course offering resolves to a tenant-matched course record and valid academic status.
- [ ] The response contract is strict, bounded and stable; malformed records fail closed.
- [ ] The learner UI handles loading, ready, verified-empty, unauthorized, unavailable and session/tenant changes without stale data leakage.
- [ ] Instructors receive only courses and rosters permitted by their assigned responsibilities.
- [ ] Course content, assessment, gradebook and collaboration features use their own authorization, persistence, audit and event boundaries.
- [ ] Replica-set, API tenant-negative, browser and accessibility tests pass on the exact candidate commit.
- [ ] Documentation, route/catalogue traceability and operational support materials are synchronized.

**Current acceptance:** existing capability policy foundation plus a partial authenticated student API/UI course-space slice and focused unit/contract tests only. No replica-set/browser execution has been verified for this increment. LRN-001 remains In progress and must not be called complete.
