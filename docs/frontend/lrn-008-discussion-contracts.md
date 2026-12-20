# LRN-008 frontend discussion contracts

This increment adds strict frontend response validators matching the LRN-008 policy contract: discussion threads, bounded plain-text posts/replies, moderation actions, and homogeneous thread/post lists.

## Validation guarantees

- Stable identifiers, schema version, UTC instants and supported enumerations are validated.
- Student-authored announcements and staff-only threads are rejected.
- Post bodies are bounded and reject active-content tags; they remain plain text and must be safely encoded by the renderer.
- Reply parent identifiers cannot self-reference.
- Moderation responses require instructor/moderator actors, a reason, an audit reference and a legal state transition.
- List validators reject the entire response if any item is malformed; they never silently drop records.

## Integration boundary

These are client-side response-shape checks, not authorization. They do not prove course membership, tenant ownership, staff privileges, durable moderation, audit/outbox atomicity, notification fan-out or persistence. No discussion API routes are assumed by this increment. The responsive learner/instructor discussion workspace remains to be built once authenticated tenant-scoped endpoints and their contracts are available. LRN-008 remains in progress.
