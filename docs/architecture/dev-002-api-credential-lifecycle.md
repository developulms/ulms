# DEV-002 — API credential lifecycle architecture

## Trust boundaries

The developer portal requests issuance, but the API derives the actor, grant, tenant/platform scope and approval evidence from IAM-005. A secure service generates a high-entropy secret, displays it once and persists only a one-way digest plus non-secret key prefix. The policy validates metadata and evaluates use against a trusted DEV-001 registered-scope catalogue; it does not generate or store secrets.

Credential scopes must be selected from a server-supplied registered-scope set sourced from the trusted DEV-001 API contract registry. Caller-provided scope strings are not sufficient evidence that a scope exists. At use time, stored credential scopes are rechecked against the current registered-scope set so removed scopes fail closed.

## Request evaluation

1. Authenticate the application credential and compare the stored digest using a constant-time primitive.
2. Resolve the trusted route scope from DEV-001's versioned API contract and current registered-scope set.
3. Verify credential status, issue/expiry window, environment, tenant/platform binding and required registered scope.
4. Atomically reserve a quota unit for the credential and route/time window before executing the request.
5. Emit metadata-only audit/usage events with credential ID, owner, tenant, route, decision, quota window and correlation ID. Never include secret, digest or authorization header values in logs.

## Lifecycle

- Issue: explicit registered scopes, environment, tenant/platform scope, quota and expiry; one-time secret reveal.
- Rotate: create replacement credential and overlap only within a bounded transition window; invalidate old credential after successful activation.
- Revoke: reasoned, optimistic-versioned transition with a timestamp that cannot predate issuance; immediate cache/session invalidation.
- Expire: server-side enforcement independent of client clocks.
- Quota: fixed or rolling windows with atomic reservation, bounded burst policy and per-route overrides.

## Current implementation boundary

The current policy supports metadata validation, tenant/platform request evaluation, constant-time digest comparison, current registered-scope checks, quota-snapshot evaluation and optimistic revocation. It does not generate secrets, persist records, reserve quota atomically, integrate with the gateway or provide the developer portal.
