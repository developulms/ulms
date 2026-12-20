# ACA-002 — Faculty, school and department management

**Status:** In progress — shared academic-organization lifecycle foundation.

## Implemented foundation

ACA-002 reuses the tenant-scoped academic organization service rather than introducing a duplicate organizational hierarchy or competing source of truth.

The current implementation provides:
- Campus, faculty, school and department types.
- Parent-type constraints and tenant-scoped parent resolution.
- Bounded ancestor paths and maximum hierarchy depth.
- Unique tenant/type/code indexing and child/ancestor lookup indexes.
- Permission-guarded create, read, list and update operations.
- Optimistic concurrency for updates, archival, restoration and reparenting.
- Leaf-only soft archival and parent-first restoration.
- Cycle/depth checks, descendant ancestry recalculation and transactional parent/subtree serialization for reparenting.
- Transactional outbox events for lifecycle changes.
- A responsive hierarchy workspace with inline edits and lifecycle actions.

The shared implementation is documented in `docs/modules/academic-organization.md` and implemented in:
- `services/api/src/academic/academic-organization.service.ts`
- `services/api/src/academic/academic-organization.controller.ts`
- `services/api/src/academic/organization.types.ts`
- `services/api/src/database/migrations/0004-academic-organizations.ts`

## Remaining acceptance

- Add academic-specific ownership rules linking faculties, schools and departments to approved academic programmes, course offerings and accountable staff.
- Add effective-dated leadership/ownership assignments and historical organization views.
- Complete workspace browser journeys and accessibility acceptance for all lifecycle paths.
- Add real replica-set tests for create/archive, restore/reparent concurrency, cross-tenant access and outbox rollback.
- Verify academic permissions are provisioned through the institutional role/grant lifecycle.
- Confirm downstream academic domains consistently resolve active organizational ownership and reject archived units.

This module is **In progress**, not Implemented or Verified. PLT-005 remains the shared platform hierarchy foundation; ACA-002 adds academic governance and downstream ownership on top of it. Do not duplicate the hierarchy collection or lifecycle engine.
