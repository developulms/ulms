# Shareable workspace navigation — Phase 108

## Changes

- Restore the selected workspace from the validated `workspace` query parameter on initial load.
- Keep workspace navigation shareable by updating the URL with the selected workspace while preserving unrelated query parameters and the URL fragment.
- Restore the previous workspace on browser Back/Forward navigation and return to the workspace tab.
- Fall back safely to the overview for unknown or invalid workspace identifiers.
- Keep route state in the URL only; do not persist credentials, tenant identifiers, records, or other sensitive session state.

## Boundaries

This increment improves navigation and deep-link behavior only. It does not claim that planned domain workspaces have operational APIs or that navigation grants authorization. All tenant data continues to require the existing authenticated request path and server-side authorization.

## Verification

Require exact-head frontend TypeScript, production build/PWA verification, tests, CodeQL, dependency review and repository-governance checks before merge.

## Search enhancement

The primary navigation search index includes each workspace's descriptive text in addition to its group heading, visible label and route identifier. A descriptive query therefore discovers destinations even when the user does not know the exact workspace name. Filtering remains client-side over the static navigation catalogue and does not reveal records or grant access.
