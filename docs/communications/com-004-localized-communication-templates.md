# COM-004 — Communication templates

## Implemented policy slice

The API now has a pure validation and rendering policy for localized plain-text communication templates. It validates stable lowercase identifiers, canonical BCP 47 locale tags, positive safe-integer version numbers, declared and required variable lists, placeholder syntax, bounded subject/body content and bounded scalar interpolation values.

The normalized metadata and variable lists are frozen before use. Unknown fields, duplicate variables, undeclared placeholders, malformed braces, missing required values, non-finite numbers, object interpolation and oversized strings are rejected.

Rendering produces plain text. It does not evaluate expressions or interpret inserted values as markup. Any future HTML or rich-text delivery adapter must apply context-appropriate output encoding at the final channel boundary.

## Not implemented by this slice

This policy alone does not provide template persistence, tenant scoping, CRUD APIs, immutable stored version history, approval/publication lifecycle, RBAC/ABAC, audit/outbox, provider delivery or an operational authoring workspace. It must not be used to claim that templates can be saved, approved, published or delivered.

## Required next acceptance increments

1. Tenant-scoped MongoDB Native persistence, strict schema validation and unique indexes for template identity and locale/version.
2. Immutable published versions with optimistic concurrency and explicit draft/review/publish/retire transitions.
3. Trusted tenant context and permission-guarded APIs; clients must not choose tenant identity or impersonate recipients.
4. Transactional audit and outbox integration.
5. Integration with COM-001 notice publishing, COM-002 audience targeting, COM-003 delivery orchestration and COM-005 user preferences.
6. Channel-specific safe rendering, locale fallback rules, provider receipts and idempotent retry.
7. Authenticated responsive authoring workspace, keyboard/screen-reader accessibility, browser E2E and replica-set tenant-isolation tests.

**Status: In Progress; whole-module acceptance remains Not verified.**
