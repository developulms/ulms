# Device persistent-storage request — Phase 165

## Change

The Devices & Offline workspace now offers an explicit user-initiated request for browser persistent storage through the Storage API. It reports whether the browser grants or declines the request, prevents duplicate requests while one is pending, and disables the action when persistent storage is already granted or the API is unavailable.

## Safety boundary

Persistent browser storage only reduces the browser's ability to evict the origin's stored data automatically. It does not create an offline cache, authorize storage of academic records, guarantee permanent retention, or replace tenant/user-scoped encryption, expiry, revocation and server-authoritative synchronization. The UI states this limitation explicitly. No academic data is written by this feature.

## Tests

Added source-contract regression coverage for the request API, persisted-state refresh, denial handling, unavailable state and the explicit offline-data limitation.

## Verification

CI, CodeQL and repository governance must pass for the pull-request head before merge.
