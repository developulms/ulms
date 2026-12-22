# COM-001 — Notice and announcement publishing

## Scope
COM-001 governs tenant-scoped announcement drafts, independent approval, immediate or scheduled publication, and withdrawal. The policy produces immutable, versioned state transitions; it does not send notifications itself.

## Implemented foundation
- Strict draft normalization for tenant, creator, audience reference, title, body, locale, version and optional canonical schedule timestamp.
- Draft → pending approval → published or scheduled → published lifecycle.
- Approval must be recorded by a different actor from the creator; persisted approval records are revalidated for identifier, canonical timestamp and creator/approver separation before later transitions.
- Validated persisted approval evidence is copied into an immutable snapshot so callers cannot mutate the policy result through a shared nested object.
- Scheduled publication is rejected until the due timestamp; publication workers must use optimistic version checks.
- Withdrawal requires a bounded audit reason and is terminal.
- Unit tests cover invalid metadata, creator/approver separation, schedule timing, optimistic concurrency and withdrawal.

## Required production integration
- Persist drafts, approvals and state transitions in tenant-scoped MongoDB collections with unique indexes and migration.
- Verify audience ownership and resolve membership using COM-002 trusted tenant services.
- Enforce authenticated publisher/approver permissions using IAM-003/IAM-004 and independent privileged controls.
- Persist the state transition, audit record and outbox event atomically; make publication scheduling idempotent and retry-safe.
- Connect approved publication to COM-003 delivery orchestration and COM-004 localized templates, honoring COM-005 preferences and mandatory system notices.
- Provide accessible, responsive communications workspace for authoring, review, scheduling, preview, withdrawal and delivery state.
- Add HTTP, replica-set, worker, browser, accessibility, load and cross-tenant acceptance tests; surface governance and delivery health in MAC/MAD.

## Acceptance boundary
This is a deterministic policy foundation only. It is not a production announcement service and does not establish that email, push or in-app bulk delivery is operational.
