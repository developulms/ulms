# COM-002 — Audience targeting and segmentation

## Scope
COM-002 defines tenant-scoped, versioned audience rules for announcements and communication delivery. Supported selectors are user IDs, roles, cohorts, departments and campuses. A recipient matches when at least one configured selector matches verified membership facts. Explicit user exclusions always take precedence.

## Security invariants
- Tenant identity is bound to the audience rule and compared with server-verified recipient membership. The evaluator is not an identity provider; callers must resolve membership from trusted authentication and tenant services.
- Suspended and revoked memberships never receive a message.
- Tenant-wide targeting is explicit and requires an approval reference from an approver distinct from the creator.
- Tenant-wide targeting cannot be combined with narrower selectors; an empty audience is rejected.
- Input is strict, bounded, immutable after normalization and rejects unknown fields, malformed IDs and duplicate selectors.
- Selector matching uses OR semantics across selector types. Exclusions are evaluated first.

## Implemented foundation
The API policy provides deterministic normalization and recipient evaluation. Unit tests cover tenant isolation, membership status, selector matching, exclusions, independent approval and invalid policy inputs.

## Production acceptance still required
- Persist versioned audiences and approval records transactionally with audit and outbox events.
- Resolve recipient memberships from authoritative tenant-scoped identity, cohort, role, department and campus services.
- Add authorization guards, REST endpoints, pagination, preview counts and recipient export protections.
- Integrate with COM-001 announcement publication and COM-003 delivery orchestration, with idempotent fan-out and suppression/revocation handling.
- Add replica-set, HTTP, worker, browser, load and cross-tenant integration tests; verify accessibility and MAC/MAD governance.
- Do not mark COM-002 complete until these production acceptance requirements pass.
