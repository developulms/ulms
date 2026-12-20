# COM-004 — Communication templates

## Scope of this increment

This increment starts COM-004 with a pure template policy for versioned, localized plain-text communication templates. It validates template identifiers, BCP 47 locale tags, positive versions, declared variables, required variables and placeholder usage. Rendering accepts only bounded scalar values and never evaluates code or interprets inserted values as markup.

## Policy

- Template identifiers are stable lowercase slugs.
- Locale tags are canonicalized using the runtime's BCP 47 locale support.
- Template versions are positive safe integers; published version history must be immutable at the persistence layer.
- Placeholder syntax is `{{variableName}}`; every placeholder must be declared.
- Required variables must be declared and supplied at render time.
- Rendering is plain text. A future HTML or rich-text renderer must apply context-appropriate output encoding at the final channel boundary.
- The policy rejects unknown fields, duplicate variables, malformed placeholders, non-scalar values and oversized content.

## Security and integration boundaries

This increment does not yet provide CRUD APIs, persistence, approval/publication lifecycle, tenant scoping, RBAC/ABAC, audit/outbox, delivery adapters or frontend authoring. Callers must bind tenant identity from trusted request context and enforce template ownership and channel-specific permissions. Template values must be sourced from authorized domain data, not arbitrary client-supplied recipient records.

## Acceptance still outstanding

1. Add tenant-scoped MongoDB Native storage, strict validator, indexes and immutable version lifecycle.
2. Add permission-guarded draft/edit/review/publish/retire APIs with optimistic concurrency.
3. Add transactional audit and outbox integration.
4. Integrate COM-001 notice publishing and COM-003 delivery orchestration without bypassing COM-005 user preferences or COM-002 audience rules.
5. Add localized fallback policy, channel-specific safe rendering and delivery-provider acceptance.
6. Add the responsive MAC/communications template authoring workspace, browser E2E and replica-set tenant-isolation tests.

COM-004 remains In Progress, not complete.


## Frontend authoring workspace

The Communications centre includes a Templates tab with a local-only composer for stable template keys, canonical BCP 47 locale selection, subject/body placeholders, variable previews and plain-text rendering. It does not persist, approve, publish or deliver templates. Tenant-scoped API persistence, immutable versioning, RBAC/ABAC, approval, audit/outbox and channel-safe provider delivery remain explicit acceptance work.
