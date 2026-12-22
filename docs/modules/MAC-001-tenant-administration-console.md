# MAC-001 — Tenant administration console

**Module ID:** MAC-001  
**Workstream:** Master Admin Console  
**Dependencies:** PLT-002 (tenant provisioning and lifecycle), IAM-005 (privileged access management)  
**Catalogue status:** In progress — privileged, two-person tenant command authorization policy implemented; tenant registry integration, execution APIs and MAC workspace remain outstanding.

## Purpose

Provide a governed Master Admin Console control surface for platform operators to provision, suspend, reactivate, deactivate and archive tenant environments. High-impact tenant lifecycle actions must be scoped, justified, independently approved, time-bounded and auditable.

## Implemented foundation

- `services/api/src/mac/tenant-administration-command-policy.ts` creates immutable tenant administration command envelopes from a trusted platform-actor context and separate approval evidence.
- Requires a platform-scoped tenant-management grant and phishing-resistant MFA verified within five minutes before the request.
- Requires independent approval from a different privileged operator, with its own grant and fresh phishing-resistant MFA evidence.
- Approval must match target tenant, action and expected tenant version exactly.
- Commands require an explicit 10–500 character reason, idempotency key, optimistic expected version, canonical UTC request/expiry times and a maximum ten-minute lifetime.
- Provisioning requires expectedVersion zero; existing-tenant lifecycle actions require a positive expected version.
- Regression tests cover platform scope, grant/permission, fresh MFA for requester and approver, independent approval, approval scope, version semantics, expiry, idempotency and strict input shape.

## Explicitly outstanding

This is a pure authorization/command-envelope policy only. It does not provide:
- trusted IAM-005 grant/session lookup, signed OIDC ACR/AMR verification or actual privileged actor authentication;
- approval workflow, quorum, immutable approval record or cryptographic evidence verification;
- PLT-002 tenant registry integration, tenant provisioning saga, environment/bootstrap orchestration or lifecycle execution;
- authenticated MAC controller/API, MongoDB command/idempotency persistence, unique indexes, optimistic tenant-version transaction or migration;
- transactional audit/outbox, command worker, retry/recovery, event delivery or MAD status updates;
- tenant registry search/list/detail, provisioning wizard, lifecycle status cards, responsive MAC workspace or accessibility tests;
- infrastructure/hosting/environment provisioning, DNS, domain, secret or Vercel synchronization;
- replica-set integration tests for concurrent commands, approval replay, stale versions, rollback and worker recovery.

## Core invariants

1. MAC tenant commands are platform-scoped; the actor's authority comes from trusted IAM-005 context, never client-supplied role or tenant fields.
2. Both requester and independent approver require fresh phishing-resistant MFA.
3. Requester and approver must be different privileged actors.
4. Approval is bound to the exact target tenant, action and expected version.
5. Commands expire within ten minutes; stale commands and stale tenant versions are rejected.
6. Every action requires an explicit reason and durable idempotency.
7. This policy authorizes a command envelope; it does not execute tenant lifecycle transitions or replace PLT-002.
8. Production execution must atomically persist command, approval, tenant transition, audit and outbox in a MongoDB replica-set transaction.
9. Break-glass operations require a separate controlled workflow and must not bypass audit or post-incident review.
10. No MAC-001 acceptance until tenant registry, APIs, provisioning saga, frontend workspace, security, audit/outbox and replica-set/browser tests pass.

## Required next delivery

Integrate IAM-005 trusted grant/session verification and PLT-002 lifecycle execution; implement approval persistence/quorum, tenant registry APIs, command worker, transactional audit/outbox, provisioning saga and recovery; build the responsive multi-card/tabbed MAC tenant workspace; add replica-set concurrency and browser/accessibility acceptance.
