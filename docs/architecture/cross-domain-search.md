# ULMS cross-domain search and discovery

## Current ANA-004 delivery slice

The search API provides bounded, tenant-scoped discovery across five active ULMS collections:

- Academic courses (active records; `academic.course.read`).
- Course offerings (active records; `academic.course-offering.read`).
- Library catalog (active records; `library.catalog.read`).
- Published notices only (`communications.notice.read`).
- Published learning content linked to an active course offering (`learning.content.read`).

Each source is queried only after its own server-side permission check. A principal without access to one domain receives no results from that source while permitted domains remain searchable. The tenant repository wrapper injects and enforces the active tenant boundary; callers cannot select a tenant identifier. Search projections return only record ID, title, safe domain subtitle, workspace destination and update time—not full notice bodies, learning content, tenant IDs or creator/audit fields.

Migration 0063 creates compound text indexes with `tenantId` as the equality prefix and domain-specific weighted text fields. Search accepts a bounded 2–120 character query and 1–50 result limit, applies a per-source cap, sorts bounded result projections and returns a merged result list.

## Frontend

The Search & Discovery route now renders a dedicated responsive workspace with live authenticated API calls, validated response contracts, loading/empty/error/denied states and navigation into the relevant domain workspace. No demo or cached results are shown when the API fails.

## Security and remaining acceptance

- Search permissions are domain-specific; inaccessible source collections are not queried.
- Draft notices and unpublished learning content are excluded.
- Learning content is returned only while its parent course offering remains active.
- All source reads use the tenant-scoped collection factory.
- Text indexes are tenant-prefixed and migration-managed.

ANA-004 remains In Progress until live replica-set query plans and tenant-negative HTTP tests pass, ABAC record-level filters are proven for every source, pagination/cursor semantics are added, and authenticated browser/accessibility acceptance is complete. Current results are a bounded first page; no claim of exhaustive full-text relevance or production scale is made.

## Focused coverage

API tests cover source permission gating, published-only visibility, active-offering validation, query/limit validation and result minimization. Wiring tests cover the API module and tenant-prefixed text index migration. Frontend tests cover authenticated route mounting and response validation.
