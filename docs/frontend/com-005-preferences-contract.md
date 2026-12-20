# COM-005 frontend contract foundation

This increment adds strict client-side contracts for the communication-preference policy being developed in parallel.

## Contract

- A server response must contain the complete academic, finance, service and system matrix.
- Each category must contain exactly the supported in-app, email and push channel booleans.
- Unknown categories, channels, incomplete server matrices and non-boolean values are rejected.
- Partial updates preserve their partial shape; omitted categories/channels are not silently expanded into a destructive replacement.
- System/security in-app delivery is forced on in both normalized server state and outgoing patches.
- Returned matrices and patches are immutable.

## Integration boundary

This is validation and request-shaping only. It does not persist preferences, read browser-local storage, claim that a remote save succeeded, send notifications, or replace server-side policy enforcement. The COM-005 API, tenant-scoped MongoDB persistence, audit/outbox, authenticated frontend transport and end-to-end tenant-isolation acceptance remain separate work.

The preferences workspace currently manages presentation-only settings on the current device. It must not present those local settings as institutional communication preferences. Once the authenticated COM-005 API is implemented, a dedicated communication-preferences panel can be wired to the server contract.
