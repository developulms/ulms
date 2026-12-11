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
