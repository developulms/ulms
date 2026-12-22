# MAC-001 — Privileged tenant administration command policy

## Trust model

The policy consumes two separate trusted objects: a platform actor context resolved by IAM-005 and an approval evidence object issued by the platform approval workflow. Neither object may be accepted from a public client payload. The service must verify active grant/session state and signed OIDC assurance claims before calling this pure policy.

## Two-person control

Requester and approver must be different platform operators. Both must present phishing-resistant MFA evidence no older than five minutes at their respective action time. Approval must exactly match target tenant, action and expected tenant version.

## Command envelope

Commands are limited to provision, suspend, reactivate, deactivate and archive. Provision uses expectedVersion zero; existing tenant actions use a positive expected version. Every command includes reason, idempotency key, canonical UTC request/expiry and a maximum ten-minute TTL.

## Execution boundary

The policy returns an immutable authorized command envelope. It does not execute PLT-002 tenant lifecycle transitions. A command worker must re-check current tenant version, grant/approval expiry and action eligibility inside a replica-set transaction that writes tenant state, command result, audit and outbox atomically.

## Not implemented

No approval service, tenant registry, provisioning saga, API controller, database persistence, worker, audit/outbox, MAC UI or browser acceptance is provided by this policy.
