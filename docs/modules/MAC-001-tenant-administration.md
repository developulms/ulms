# MAC-001 — Tenant administration console

**Programme module:** MAC-001  
**Workstream:** Master Admin Console  
**Current status:** Planned — this document establishes implementation and acceptance boundaries; it does not claim that tenant lifecycle operations are implemented.

## Purpose

Provide authorized platform operators with a single control-plane workspace to provision, onboard, activate, suspend, resume, retire and inspect tenant institutions. The console is a platform-governance surface, not an institution-scoped tenant settings page.

## Operator workspace

The responsive MAC workspace must provide:

- A searchable, paginated tenant inventory with stable tenant identifiers, lifecycle state, region, created/updated timestamps and onboarding status.
- A tenant detail view with lifecycle history, provisioning milestones, enabled capabilities and linked operational status.
- A guided provisioning flow that validates tenant slug/identity, institution profile, region/timezone/currency defaults, initial administrator invitation and approved deployment/configuration prerequisites before committing.
- Explicit lifecycle actions with reason codes, impact preview, confirmation and resulting operation identifiers.
- A recoverable onboarding checklist with per-step state, retry eligibility and clear blocked/failed reasons.
- Read-only audit history and links into MAD operational visibility.

The UI must follow the approved ULMS modular, multi-card, multi-tabbed responsive design and remain usable on mobile/PWA layouts.

## Security and isolation invariants

1. Platform actions require a trusted platform-operator identity, current privileged authorization and signed recent MFA step-up; client-supplied role or tenant headers are never authority.
2. Tenant creation and lifecycle changes are audited and correlated to an operation/request identifier.
3. Tenant-scoped work is bound to trusted server context. Platform-wide operations use a distinct privileged context and must not silently inherit the active institution tenant.
4. Provisioning is idempotent and retry-safe. Duplicate submissions cannot create duplicate tenants, initial administrators or resource allocations.
5. Suspension blocks new tenant operations according to policy without destroying tenant data. Retirement/deprovisioning is a separate, approval-governed and retention-aware process.
6. Cross-tenant reads and mutations are denied by default. Inventory responses expose bounded operational metadata, not tenant business records or secrets.
7. External hosting, identity-provider and billing actions use provider adapters, durable orchestration and compensating actions; no browser-side secret handling.
8. All state transitions and their audit/outbox evidence commit atomically where supported by the MongoDB replica-set transaction boundary.

## API and persistence acceptance

- Versioned platform control-plane endpoints for inventory, detail, provisioning preview/commit, lifecycle transition, onboarding status and lifecycle history.
- Strict DTO validation, bounded pagination/filtering, stable error contracts and optimistic concurrency for state transitions.
- MongoDB-native tenant registry with controlled unique indexes for canonical tenant identifiers and idempotency keys.
- Replica-set integration tests for concurrent provisioning, duplicate idempotency keys, transition races, transaction rollback, audit/outbox atomicity and cross-tenant denial.
- Explicit state machine with legal transitions; no direct arbitrary status patch endpoint.
- Durable outbox-driven onboarding orchestration with retry limits, dead-letter visibility and compensation policy.

## Acceptance checklist

- [ ] Platform operator authorization and recent MFA are enforced server-side for every mutation.
- [ ] Tenant inventory/detail are paginated, bounded and do not leak tenant records or secrets.
- [ ] Provisioning validates uniqueness and prerequisites and is safe under retries/concurrency.
- [ ] Onboarding steps are durable, observable and independently retryable.
- [ ] Activation/suspension/resumption transitions follow a documented state machine.
- [ ] Retirement/deprovisioning has retention, export, approval and recovery safeguards.
- [ ] Every state transition has attributable audit and durable event evidence.
- [ ] Replica-set HTTP integration tests prove transaction, idempotency and tenant-isolation behavior.
- [ ] MAC workspace is responsive and connected to the authorized API; no mock data is presented as live state.
- [ ] MAD shows aggregate tenant onboarding/lifecycle status without exposing sensitive tenant data.
- [ ] Runbook, OpenAPI contracts, module catalogue and frontend/API crosswalk are synchronized.

## Explicit non-goals

- This module does not replace institution-level tenant settings.
- It does not expose raw MongoDB access or secrets to operators.
- It does not seed synthetic demo records in production.
- It does not treat a successful UI submission as proof of completed provisioning; the server's durable operation state is authoritative.

## Dependencies

PLT-002, IAM-005, PLT-001, INT-001, INT-003 and the shared audit/outbox foundations.

## Delivery sequence

1. Verify and reuse existing tenant registry, identity, authorization, audit and outbox primitives; avoid parallel implementations.
2. Define state machine, API contracts, indexes and replica-set acceptance tests.
3. Deliver the dedicated MAC tenant inventory/detail/provisioning/lifecycle workspace.
4. Integrate durable onboarding adapters and MAD aggregate status.
5. Promote status only after end-to-end acceptance passes.
