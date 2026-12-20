# LRN-008 — Course discussions and collaboration

## Implemented increment

Adds immutable policy contracts for course discussion threads, plain-text posts/replies and moderation actions. Threads distinguish ordinary discussions from instructor/moderator announcements and course-member from staff-only visibility. Thread/post metadata uses UTC timestamps, bounded text and stable identifiers. Moderation validates hide/restore, lock/unlock and remove transitions, requiring a staff role, reason and audit reference.

## Security and rendering boundaries

This policy does not prove that the actor is enrolled or staff for the target course, establish tenant context, or authorize an action. The service must derive membership and role from trusted IAM/course membership, apply record-level tenant checks and persist audit/outbox evidence atomically. Plain-text storage must still be safely encoded at render time; this policy is not an HTML sanitizer. Attachments and rich content are deliberately excluded.

## Acceptance still outstanding

- Tenant-scoped thread/post collections, indexes, optimistic concurrency and durable moderation history.
- IAM-003 and LRN-001 membership/role checks on every read/write; staff-only thread visibility.
- Thread subscriptions, mentions, notification fan-out, unread counts and course-level moderation settings.
- Attachment scanning/storage, rich content editor with safe rendering and accessibility.
- Report/flag workflow, moderator queues, retention and legal deletion controls.
- The responsive learning workspace now specifies learner/instructor discussion, subscriptions, reporting and moderation workflows; wiring these flows to authenticated APIs, plus PWA/offline read-only behavior, remains outstanding.
- Cross-tenant, race, moderation authorization, authenticated HTTP, replica-set and browser E2E acceptance.

LRN-008 remains **In progress**, not complete. This increment validates metadata and transition intent only; it does not persist conversations or enforce course membership.
