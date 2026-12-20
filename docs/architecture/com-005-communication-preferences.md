# COM-005 — User communication preferences

## Implemented increment

Adds a typed preference policy for academic, finance, service and system communication across in-app, email and push channels.

- Complete defaults are provided for every category/channel combination.
- Partial user updates preserve unspecified defaults.
- Unknown categories/channels and non-boolean values are rejected.
- Normalized preference matrices are immutable.
- System/security notices remain available in the authenticated in-app inbox even when a user attempts to disable that channel.
- Channel decisions are centralized in a pure helper so dispatch adapters can apply the same policy consistently.

## Delivery and privacy boundaries

This helper does not send messages, register push tokens, or grant access to notification content. Channel providers must still enforce verified recipient identity, tenant scope, consent/legal requirements and provider-specific delivery controls. Sensitive financial or academic content should not be copied into untrusted push previews.

## Remaining acceptance work

- Persist preferences in tenant-scoped MongoDB with strict schema and unique tenant/subject keys.
- Add authenticated self-service API endpoints and trusted subject/tenant context.
- Add change audit/outbox events and consent/version history.
- Integrate policy with notification dispatch, email/push adapters and retry handling.
- Add frontend preference workspace and end-to-end tenant-isolation tests.

COM-005 remains an implementation increment; catalogue status is unchanged.
