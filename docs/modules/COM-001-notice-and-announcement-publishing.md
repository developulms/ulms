# COM-001 — Notice and announcement publishing

**Programme status:** In progress  
**Live acceptance:** Not verified  
**Dependency:** IAM-003 — Permission and policy enforcement

## Scope

COM-001 defines the institutional notice lifecycle for authorized publishers: draft creation, scheduled publication, immediate publication when due, editing boundaries and withdrawal. It is separate from audience targeting/segmentation (COM-002), delivery orchestration (COM-003), templates (COM-004) and user preferences (COM-005).

## Implemented foundation

The development repository contains `services/api/src/communications/notice-publishing-policy.ts` with:

- Strict identifier, category, bounded plain-text and canonical UTC instant validation.
- Immutable draft construction; the helper does not persist or publish notices.
- Fail-closed tenant-scope verification and explicit publish/withdraw permission gates.
- Draft-to-scheduled and draft/scheduled-to-published transition checks.
- Future scheduling and expiry-window enforcement.
- Idempotent repeated publish and withdraw decisions.
- Automated Node tests for valid/invalid input, permissions, scheduling, expiry and lifecycle transitions.

The policy is pure. It does not authenticate an actor, establish tenant context, resolve actual permissions, write data or dispatch messages. Callers must derive tenant scope and permissions from trusted server context, then persist transitions with audit/outbox behavior transactionally.

## Remaining implementation

1. Tenant-scoped notice API contracts for create, list, update, schedule, publish and withdraw.
2. MongoDB-native notice collection, strict validator, indexes and versioned migration.
3. Versioned editing, approval/review and concurrency control.
4. Integration with COM-002 audience targeting and COM-003 durable delivery orchestration.
5. Transactional audit/outbox events and reliable scheduling/worker processing.
6. Dedicated responsive publisher and recipient workspaces with loading, empty, error, unauthorized and conflict states.
7. Replica-set HTTP tenant-isolation tests and browser end-to-end acceptance.

Do not claim this module operational or accepted until the full workflow and acceptance evidence exist.
