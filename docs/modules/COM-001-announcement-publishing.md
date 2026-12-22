# COM-001 — Notice and announcement publishing

## Scope
COM-001 governs tenant-scoped announcement drafts, independent approval, immediate or scheduled publication, and withdrawal. The policy produces immutable, versioned state transitions; it does not send notifications itself.

## Implemented foundation
- Strict draft normalization for tenant, creator, audience reference, title, body, locale, version and optional canonical schedule timestamp.
- Strict tenant-announcements collection migration 0056 with JSON schema validation and tenant/status and tenant/author indexes.
- A dedicated responsive AnnouncementWorkspace component with tenant-bound list/create/filter and draft/publish/withdraw controls. This is a frontend foundation only; it is not connected to a production announcements API yet.
- Draft → pending approval → published or scheduled → published lifecycle.
- Approval must be recorded by a different actor from the creator; persisted approval records are revalidated for identifier, canonical timestamp and creator/approver separation before later transitions.
- Validated persisted approval evidence is copied into an immutable snapshot so callers cannot mutate the policy result through a shared nested object.
- Scheduled publication is rejected until the due timestamp; publication workers must use optimistic version checks.
- Withdrawal requires a bounded audit reason and is terminal.
- Unit tests cover invalid metadata, creator/approver separation, schedule timing, optimistic concurrency and withdrawal.

## Required production integration
- Implement the production tenant-scoped persistence/service/controller layer against migration 0056; verify schema fields match the approval lifecycle and add any required forward-only migration before changing the schema.
- Align the current frontend contract and lifecycle controls with the independent-approval policy: the present component exposes direct draft publish and reasonless withdrawal, which must not be treated as approved production behavior.
- Persist drafts, approvals and state transitions in tenant-scoped MongoDB collections with unique indexes and migration.
- Verify audience ownership and resolve membership using COM-002 trusted tenant services.
- Enforce authenticated publisher/approver permissions using IAM-003/IAM-004 and independent privileged controls.
- Persist the state transition, audit record and outbox event atomically; make publication scheduling idempotent and retry-safe.
- Connect approved publication to COM-003 delivery orchestration and COM-004 localized templates, honoring COM-005 preferences and mandatory system notices.
- Provide accessible, responsive communications workspace for authoring, review, scheduling, preview, withdrawal and delivery state.
- Add HTTP, replica-set, worker, browser, accessibility, load and cross-tenant acceptance tests; surface governance and delivery health in MAC/MAD.

## Acceptance boundary
The current merged/committed artifacts are a deterministic policy foundation, strict collection migration and frontend workspace foundation only. There is no verified production announcement API/service, independent approval persistence, scheduled publication worker or bulk email/push/in-app delivery. COM-001 remains partial and unaccepted.
