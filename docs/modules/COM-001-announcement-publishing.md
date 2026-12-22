# COM-001 — Notice and announcement publishing

## Scope
Tenant-scoped announcement lifecycle for drafts, independent approval, scheduled/immediate publication and audited withdrawal.

## Implemented increment
- Immutable draft normalization with tenant, creator, audience reference, canonical locale, bounded content and optional canonical schedule.
- Version-checked transitions; creator-only submission; approval by a different actor; scheduled publication is blocked until due; withdrawal is terminal and requires an auditable reason.
- Unit tests cover normalization, malformed input, approval separation, scheduling, optimistic concurrency and withdrawal.

## Production acceptance still required
Persist drafts and approvals in tenant-scoped MongoDB collections with indexes/migrations; enforce tenant context and IAM-003/IAM-004 permissions; validate audience ownership through COM-002; commit state, audit and outbox atomically; implement idempotent scheduler/workers; integrate COM-003 delivery orchestration, COM-004 templates and COM-005 preferences; build the responsive authoring/review/scheduling workspace; add replica-set, HTTP, worker, browser, accessibility, load and cross-tenant acceptance; expose operational health in MAC/MAD.

## Boundary
This is a deterministic policy foundation, not a production announcement service or proof of email/push/in-app bulk delivery.
