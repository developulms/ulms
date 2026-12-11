# Frontend tenant-switch isolation

## Behavior

The application treats a tenant change as a client-side data boundary:

- Abort outstanding GET requests issued under the previous tenant context.
- Ignore abort errors from calendar, calendar-policy and organization loaders so a cancelled old request cannot overwrite the new tenant's loading state.
- Immediately clear tenant-scoped calendar, policy and organization data plus open edit/history state before the new tenant is rendered.
- Reload the active workspace's tenant-backed data under the newly selected tenant context.
- Remount the Gradebook workspace on tenant changes so its offering identifier, assessment list and draft form state cannot carry into another institution.
- On sign-out, cancel outstanding tenant reads before clearing the session.

Non-GET requests are deliberately not cancelled by this client-side mechanism: aborting a browser request does not guarantee that the server transaction was cancelled. Mutations continue to be governed by the server's authenticated principal, tenant context, authorization checks and transaction boundaries.

## Security boundary

This is defense-in-depth for stale browser state and request races. It does not replace server-side tenant isolation. The API remains responsible for deriving tenant context from the verified session and enforcing tenant ownership for every operation.
