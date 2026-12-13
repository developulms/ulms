# MAC demo-data inventory availability integrity — phase 177

## Finding

The MAC demo-data frontend calls the `/platform/mac/demo-data` control-plane routes, but the current platform-admin module does not register that controller or expose the corresponding approval and dataset-management API. The tenant demo-fixture consumer is a separate read-only tenant-scoped API and does not provide MAC administration.

## Frontend correction

- Track inventory as `idle`, `loading`, `ready` or `unavailable`.
- Display an empty inventory only after a valid successful inventory response confirms that no datasets are registered.
- On request failure or invalid response, clear unverified inventory and show an explicit unavailable state; distinguish an authorization denial from an unavailable control-plane API.
- Hide unverified dataset rows and disable fixture creation, approval and dataset mutations until a valid inventory response is received.
- Keep refresh available so the console can recover when the backend control-plane API is delivered.

## Capability boundary

This phase prevents an unavailable API from being misrepresented as an empty inventory. It does not implement the missing MAC demo-data administration API, independent approval persistence, dataset create/enable/disable/hide/remove operations, or their platform audit and replica-set acceptance tests. No demo-data administration is claimed operational until those backend capabilities are implemented and verified.

## Verification

Regression coverage is added in `apps/web/src/mac-demo-data-console.test.mjs` for the unavailable state and for the requirement that empty inventory is shown only after a validated successful response.
