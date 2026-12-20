# ULMS digital library resources — LIB-002

**Status:** In progress. This delivery slice adds tenant-scoped digital resource registration and discovery; it does not claim a production provider entitlement integration.

## API contract

- `POST /library/digital-resources` registers a digital resource against an existing active `library_catalog` record whose `materialType` is `digital`.
- `GET /library/digital-resources` returns the active tenant-owned administrative resource list to callers with `library.digital-resource.read`.
- `GET /library/digital-resources/available` returns only resources allowed by the authenticated tenant role and current licence window to callers with `library.digital-resource.access`.

The create operation runs in a MongoDB replica-set transaction, inserts through `TenantMongoCollectionFactory`, and appends `library.digital-resource.created` to the transactional outbox in the same transaction. The tenant collection wrapper supplies immutable tenant scoping to reads and writes.

## Access and licence model

- `open`: open-access material, discoverable to authenticated tenant users granted the digital-resource access permission.
- `institutional`: material licensed for the institution and discoverable to authenticated tenant users granted that permission.
- `roles`: material visible only when at least one authenticated principal role matches the explicit, bounded role allowlist.
- A resource is not available when suspended/archived or when its licence expiry is at or before the current time.
- The available-resource response excludes administrative attribution fields.
- A resource is discoverable only while its parent digital catalog record remains active. Withdrawing the catalog record therefore removes its child resources from the available list.

## Input and persistence safeguards

- Only own enumerable data properties from the exact create-field allowlist are accepted; accessors, symbols and unknown fields are rejected.
- Provider URLs must be HTTPS, must not contain embedded credentials, and cannot target localhost names. ULMS stores and displays external links; this service does not fetch provider URLs or proxy licensed content.
- Role codes and lists are bounded, validated and duplicate-free. Role lists are required only for role-restricted resources.
- Licence expiry accepts canonical UTC timestamps in the future.
- Migration `0062` requires the strict catalog validator, creates a strict schema validator for `library_digital_resources`, refuses incompatible pre-existing validators and creates tenant-scoped lookup/uniqueness indexes.

## Frontend

The existing authenticated Library workspace now includes a digital resources panel. It validates API response shapes, loads only resources returned by the permissioned available-resource endpoint, offers registration against active digital catalog records, and keys component state by the active tenant. It does not seed demo resources or fabricate provider links.

## Remaining acceptance

- Configure a trusted provider host allowlist and provider-specific entitlement/SSO adapter before production licensed-provider use.
- Add resource suspension, retirement and licence-renewal lifecycle operations with audited transitions.
- Verify tenant isolation and access-denial behavior against an actual MongoDB replica set over HTTP.
- Complete browser E2E and accessibility review for the digital-resource workflow.
- Validate links and entitlement behavior against real institution-licensed providers.

**Acceptance statement:** the tenant-scoped registration/discovery slice is implemented; LIB-002 remains In Progress until all remaining controls and acceptance evidence are complete.
