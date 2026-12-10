# Institutional organization hierarchy

The university tenant is the root institution boundary. This module manages the tenant's internal organizational units:

- Campus (root unit within a university tenant).
- Faculty.
- School.
- Department.

Faculties and schools may be root units or children of a campus. Departments must belong to a faculty or school. Parent references are loaded through the tenant-scoped repository and must resolve to an active unit in the same tenant.

## Data model

Each organization document contains a stable ID, tenant ID, code, name, type, parent ID, bounded ancestor ID list, depth, lifecycle status and creator/updater attribution. A reference/ancestor model is used rather than embedding all descendants, because institutional units can grow and are queried independently.

## Integrity controls

- Unique index on (tenantId, type, code).
- Child lookup index on (tenantId, parentId, status, type, name).
- Ancestor lookup index on (tenantId, ancestorIds).
- Maximum hierarchy depth of three levels below the tenant root.
- Parent type constraints and active-parent checks.
- Tenant-scoped repository reads/writes.
- Create and update events written to the transactional outbox in the same transaction.
- Name updates require `academic.organization.update`, are restricted to active organizations, and use an `expectedUpdatedAt` compare-and-set token to reject stale edits.
- The update request accepts only `name` and `expectedUpdatedAt`; tenant ID, type, code, parent, status and audit fields cannot be changed through this route.
- Archival requires `academic.organization.archive`, a current `expectedUpdatedAt` token and an active record. Only leaf units can be archived; active children must be archived first. The operation soft-archives the record and writes `academic.organization.archived` to the transactional outbox.
- Creating a child conditionally advances the parent version in the same transaction. Archival also writes that parent record after checking for active children, serializing child creation against archival and preventing a concurrent child from being committed beneath an archived parent.
- Archived units are excluded from active hierarchy listings and cannot be used as parents for new units. Reparenting requires `academic.organization.reparent`, a canonical `expectedUpdatedAt` token and an active target parent of a type permitted by the unit's type. Departments cannot become roots; campuses remain roots; faculties and schools may be roots or children of campuses. The operation prevents self/descendant cycles, enforces maximum depth, recalculates ancestry/depth for every descendant (including archived descendants), and locks old/new parents plus the moved subtree in one transaction to serialize concurrent child creation and parent archival. It emits `academic.organization.reparented` through the transactional outbox. Restoration requires `academic.organization.restore`, a canonical `expectedUpdatedAt` token and an active parent; child units must be restored after their parent. Child restoration advances the parent version in the same transaction to serialize against concurrent parent archival, and emits `academic.organization.restored` through the transactional outbox.

Archived-record browsing, historical effective dates and institutional-level policy rules are not yet implemented.

**Status:** Create/list/read and permission-guarded name-update API are implemented. The update path performs a tenant-scoped read, permission check, active-state check, optimistic concurrency compare-and-set, and transactional outbox write. Focused tests cover update authorization, stale-write rejection and transactional event publication; live replica-set HTTP tests cover same-tenant update, cross-tenant denial and stale update. The frontend hierarchy now exposes inline name editing with the server-issued `updatedAt` concurrency token; server authorization remains authoritative. The API supports leaf-only soft archival with a dedicated permission, optimistic concurrency, active-child prevention, parent-version serialization against concurrent child creation and a transactional outbox event; the frontend exposes an archive action for active leaf units, with explicit soft-archive confirmation and API-authoritative authorization/concurrency checks. The backend now supports parent-first restoration with dedicated authorization, optimistic concurrency and transactional outbox publication; the frontend exposes an archived-record view and parent-first restore actions; the backend remains authoritative for permission, parent-state and concurrency checks. Reparenting is available through the backend API and the frontend now exposes a constrained Move editor for active faculties, schools and departments; the UI excludes self/descendant targets and targets that exceed the supported depth, while backend validation remains authoritative. Historical effective dates and institutional-level policy rules remain unimplemented; the module remains in progress pending CI and full lifecycle acceptance.
