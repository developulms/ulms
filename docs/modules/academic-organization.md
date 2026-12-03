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
- Create events written to the transactional outbox in the same transaction.

Reparenting, archival workflows, historical effective dates and institutional-level policy rules are not yet implemented.

**Status:** Initial create/list/read API and MongoDB schema/index migration are committed. Focused service tests cover tenant-owned transactional creation, campus-to-faculty hierarchy construction, invalid parent-type rejection and permission enforcement. The module remains in progress and awaits passing CI, end-to-end tests, identity-provider integration and full lifecycle workflows.
