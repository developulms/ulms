# LRN-003 — Learning activities and resources

**Programme status:** In progress  
**Live acceptance:** Not verified  
**Dependencies:** LRN-001 — Course learning workspace

## Scope

LRN-003 provides the learner/instructor activity layer inside an authorized course offering. It covers lessons, readings, videos, links and learning resources; activity instructions; effective availability windows; and per-learner completion state. It is distinct from assignment submission (LRN-004), assessment/examination management (LRN-005), the gradebook (LRN-006), and the versioned content-management lifecycle (LRN-002).

## Implemented foundation

The development repository now contains `services/api/src/learning/learning-activity-policy.ts` with:

- Strict activity type, identifier, plain-text, completion-mode and canonical UTC instant validation.
- Immutable draft construction; this helper does not persist or publish an activity.
- Availability-window checks that fail closed before opening and after closing.
- Learner completion eligibility requiring active enrolment and self-attested mode.
- Staff completion eligibility requiring assigned course scope and an explicit management permission.
- Monotonic completion transitions and idempotent repeated completion handling.
- Automated Node test coverage for malformed input, unsupported fields, availability boundaries, enrolment, staff scope, permission, and terminal completion state.

The policy is pure. It does not authenticate an actor, establish tenant context, query enrolments, or write data. Callers must resolve all identity, tenant, course, offering, assignment and permission facts from trusted server-side records.

## Remaining implementation

1. Tenant-scoped activity and resource API contracts for create, list, update, publish, archive and learner visibility.
2. MongoDB-native activity collection, strict validator, indexes and versioned migration.
3. Per-learner completion ledger with optimistic concurrency, idempotency and audit/outbox.
4. Integration with LRN-001 course workspace authorization and LRN-002 versioned content.
5. Dedicated responsive learner/instructor activity workspace, empty/error/loading states, keyboard and screen-reader acceptance.
6. HTTP tests on a MongoDB replica set for tenant isolation, availability boundaries, permission denials, duplicate completion and concurrent updates.
7. Browser end-to-end acceptance across student, instructor and course-administrator roles.

## Acceptance evidence required

Do not mark LRN-003 complete until the API, persistence, authorization, audit/outbox, frontend journeys and replica-set/browser tests above are implemented and pass. The current policy increment is only a foundation and does not change the live-acceptance state.
