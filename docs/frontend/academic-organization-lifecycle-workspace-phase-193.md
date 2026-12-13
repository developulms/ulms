# Academic organization lifecycle frontend coverage — Phase 193

## Scope

The academic organization controller already provides tenant-authorized create, update, reparent, archive, restore, list and get operations. The React application already integrates these operations in its organization workspace. This phase adds regression coverage for the full vertical slice rather than creating a duplicate workspace.

## Verified frontend behavior

- Loads active and archived hierarchies separately, including descendants.
- Bounds traversal depth and record count; rejects duplicate IDs and refuses to display a partial hierarchy.
- Supports campus, faculty, school and department creation with parent-type validation.
- Supports optimistic-concurrency name updates, subtree reparenting, soft archive and restore.
- Requires explicit confirmation for move, archive and restore operations.
- Prevents moving a node into its own descendant and enforces supported hierarchy depth.
- Provides active/archive views, search, type filters, and parent-first restoration guidance.
- Displays server authorization and conflict failures without inventing local records.

## Security and integrity

The browser sends the requested operation and expected record version; the API remains authoritative for tenant context, permissions, hierarchy invariants and concurrency. The frontend clears hierarchy state when tenant context changes and rejects incomplete or duplicate hierarchy responses.

## Acceptance

The Phase 193 node:test suite checks the React/API route contract, permission coverage, safe hierarchy traversal, optimistic concurrency, destructive-action confirmation and key workspace controls. It supplements (and does not replace) API service and integration tests.
