# MAC activation runbook

## Purpose

This runbook defines the operational acceptance path for the ULMS Multi-provider Administration Console (MAC). MAC is the control plane for planning, approving, executing, observing and rolling back deployments across independently hosted ULMS components.

The provider catalogue and adapter contract are policy foundations. They are not evidence that a provider account is connected, that an adapter can provision resources, or that a deployment has succeeded.

## Required control-plane boundaries

1. **Control plane** — authenticated MAC API, tenant and platform authorization, deployment-plan validation, approval workflow, durable operation records and audit events.
2. **Provider adapters** — independently versioned integrations that implement only declared capabilities. Every adapter must have contract tests and provider sandbox evidence before being marked certified.
3. **Credential broker** — resolves opaque secret references at execution time. Secret values must never enter plans, logs, audit events, browser code, build artifacts or Git.
4. **Execution workers** — claim durable operations using leases and fencing tokens, enforce idempotency, apply bounded retries, persist every state transition and emit audit/outbox events.
5. **Workload plane** — frontend, API, workers, database, object storage, queues and identity services. Components may be distributed across providers.

## Deployment operation lifecycle

`requested -> validated -> awaiting-approval -> approved -> queued -> executing -> verifying -> succeeded`

Failure path:

`executing|verifying -> failed -> rollback-pending -> rolling-back -> rolled-back`

An operation may be cancelled only before execution begins. Terminal states are immutable; a retry creates a new operation linked to the prior operation. Every transition must use optimistic version checks, a durable idempotency key, actor identity and timestamp. Worker claims require an expiring lease and monotonically increasing fencing token so a stale worker cannot overwrite a newer attempt.

## Provider certification gates

An adapter cannot be marked certified until all of the following are evidenced:

- Provider identity and account ownership are verified through the provider's supported authorization flow.
- The adapter's declared capability set is tested against the connected account and selected plan/region.
- Secret resolution uses a secret-manager reference and least-privilege scopes.
- Read, create, update, health-check and delete/rollback behaviours are contract-tested where supported.
- Mutating calls use idempotency keys; retries are bounded and respect provider rate limits.
- Tenant isolation, request signing, webhook verification, audit redaction and error sanitization are tested.
- Sandbox deployment, post-deployment smoke tests and rollback are demonstrated.
- Capability evidence records provider, account scope, region, plan, adapter version, test time and expiry.

A provider name in the catalogue is not a certification. A static-hosting profile must not be inferred to support API processes, workers, private networking, managed databases or scheduled jobs.

## ULMS reference topology

The topology is selected from verified capabilities, not from a user choosing a single vendor:

- Web/PWA: static hosting or edge platform with SPA fallback and TLS.
- API: supported Node.js or OCI runtime with private connectivity to data services.
- Workers: long-running process or scheduled job runtime with bounded execution and durable queue/outbox access.
- Database: managed MongoDB replica set or compatible cluster, private network access, backups and tested restore.
- Files: object storage with private buckets, signed access and lifecycle policy.
- Identity: trusted OIDC provider with issuer, audience, JWKS rotation and revocation support.
- Observability: centralized logs, metrics, traces, alerting and deployment health evidence.

A shared-hosting provider may host the static web artifact while API, workers and data services run elsewhere.

## Environment promotion

- **Development:** synthetic data only; rapid iteration; no production credentials.
- **Preview:** immutable artifact, isolated tenant/data, smoke tests and review links.
- **Production:** independent approval, recent phishing-resistant MFA, budget check, network isolation, backup/recovery policy, no demo data, maintenance/rollback plan and post-deployment verification.

Promote the same immutable artifact digest between environments. Do not rebuild different code for production after preview approval.

## End-to-end acceptance scenarios

1. Anonymous visitor loads the public portal and application shell over HTTPS.
2. Authorized user signs in through configured OIDC; invalid issuer, audience, signature and revoked session are rejected.
3. Tenant A users cannot read or mutate Tenant B records through API, search, exports, background jobs or object storage.
4. Student discovers an offering, enrolls where permitted, accesses course material and submits an assignment.
5. Lecturer manages course content, publishes an assessment, records grades and releases results under policy.
6. Administrator manages academic structures and role assignments with audited, scoped permissions.
7. Outbox events are delivered once logically despite retries; failed delivery is visible and recoverable.
8. Upload/download permissions, malware scanning hooks, retention and signed URL expiry are verified.
9. Database backup is restored into an isolated environment; integrity and tenant boundaries are checked.
10. A preview deployment is rolled back; traffic returns to the last known-good artifact and audit evidence is retained.

## Release exit criteria

A release is not accepted because CI is green alone. It requires:

- All required unit, integration, security and contract tests passing.
- Provider adapter certification evidence for every provisioned resource.
- Deployment operation history with no unresolved state or expired worker lease.
- API readiness, frontend smoke tests and critical user journeys passing.
- Database migration and rollback/forward-recovery evidence.
- Backup restore evidence within the approved recovery objectives.
- Security review of IAM, secrets, network boundaries and tenant isolation.
- Independent production approval and a verified rollback target.

## Current known state

- Provider-neutral architecture and capability catalogue are present in the repository.
- API container build and CI workflows exist.
- The catalogue and policy checks do not provision infrastructure.
- Live provider connectors, connected account credentials, production database, production OIDC and full end-to-end acceptance remain separate implementation and onboarding gates.
- WordPress.com is the public information portal; it is not the ULMS API/database hosting platform.

## Execution sequence

1. Implement durable MAC deployment-operation records, transition policy, lease/fencing and audit/outbox integration.
2. Implement the provider-adapter runtime and secret-broker interface behind strict allowlists.
3. Add one sandbox-certified adapter per required capability family; do not hard-code a preferred provider.
4. Add environment inventory, deployment plans, cost controls, health checks and rollback orchestration.
5. Connect provider accounts through an authenticated UI/secret manager, never through chat or source control.
6. Run preview deployments and the end-to-end acceptance scenarios before requesting production approval.
