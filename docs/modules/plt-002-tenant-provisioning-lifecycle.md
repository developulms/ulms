# PLT-002 — Tenant provisioning and lifecycle

**Status:** In progress — lifecycle transition policy foundation only.

## Scope

Define explicit, versioned tenant lifecycle transitions for provisioning, activation, suspension, retirement and failed provisioning recovery. Tenant lifecycle operations are privileged platform actions; this pure policy does not itself authorize actors or perform infrastructure provisioning.

## Implemented increment

- Strict tenant identifier, lifecycle state and version validation.
- Explicit transition matrix: provisioning → active/provisioning_failed; active ↔ suspended; active/suspended → retiring; retiring → retired or active; provisioning_failed → provisioning.
- Retired is terminal.
- Expected-version check and monotonically incremented version on each valid transition.
- Immutable normalized records and focused transition-matrix tests.

## Acceptance still outstanding

- MAC-authorized provisioning workflows and tenant ownership/identity verification.
- MongoDB Native tenant registry, unique indexes, strict validators and atomic compare-and-set transactions.
- Idempotent provisioning saga across database, identity provider, storage, billing and integrations.
- Audit and transactional outbox events for every transition; retry/dead-letter and compensation workflows.
- Tenant suspension enforcement across API, sessions, workers, integrations, storage and scheduled jobs.
- Retirement retention/legal-hold policy, export, deletion and recovery safeguards.
- MAD onboarding progress, lifecycle health and failed-provisioning observability.
- Cross-tenant negative tests, replica-set transaction tests, HTTP/worker acceptance and MAC/MAD end-to-end flows.

Do not expose lifecycle transitions to tenant users as self-service administrative authority. Keep PLT-002 In progress until all acceptance gates pass.
