# OFF-001 — Progressive Web App shell and installability delivery record

**Date:** 2026-12-20  
**Repository:** developulms/ulms  
**Branch:** `execution/91-module-planned-delivery-20261220`  
**Status:** In progress — not complete

## Delivered increment

- Provides a versioned web app manifest and installable app-shell metadata/icons.
- Uses the service worker and Workbox to precache static shell assets and clean obsolete caches.
- Excludes API paths and authenticated/protected data from navigation fallback and static precaching.
- Provides an explicit browser install prompt rather than forcing installation.
- Provides network-state/offline-shell messaging and prompt-based service-worker update handling.
- Keeps authentication tokens and authenticated API responses out of service-worker caches.
- Added frontend tests to guard install-prompt ownership and prevent duplicate or conflicting install controls.

## Remaining acceptance work

- Run and verify the exact-head frontend typecheck/build/test suite across supported browser targets.
- Complete accessibility, manifest/icon, install/update and offline-shell browser E2E checks.
- Verify cache-version migration and rollback behavior across service-worker updates.
- Keep authenticated IndexedDB persistence, durable synchronization, conflict resolution and device registration/SDK as separately scoped OFF-002–OFF-005 modules; do not silently fold them into OFF-001.

## Status rule

This increment covers the installable shell and safe offline fallback only. OFF-001 remains In Progress until cross-browser install/update/offline acceptance passes. It does not claim that offline data persistence or synchronization is complete.
