# DEV-002 — API credential lifecycle architecture

## Trust boundaries

The developer portal requests issuance, but the API derives the actor, grant, tenant/platform scope and approval evidence from IAM-005. A secure service generates a high-entropy secret, displays it once and persists only a one-way digest plus non-secret key prefix. The policy in this increment validates metadata and evaluates use; it does not generate or store secrets.

## Request evaluation

1. Authenticate the application credential and compare the stored digest using a constant-time primitive.
2. Resolve the trusted route scope from DEV-001's versioned API contract.
3. Verify credential status, issue/expiry window, environment, tenant/platform binding and required scope.
4. Atomically reserve a quota unit for the credential and route/time window before executing the request.
5. Emit metadata-only audit/usage events with credential ID, owner, tenant, route, decision, quota window and correlation ID. Never include secret, digest or authorization header values in logs.

## Lifecycle

- Issue: explicit scopes, environment, tenant/platform scope, quota and expiry; one-time secret reveal.
- Rotate: create replacement credential and overlap only within a bounded transition window; invalidate old credential after successful activation.
- Revoke: reasoned, optimistic-versioned transition with immediate cache/session invalidation.
- Expire: server-side enforcement independent of client clocks.
- Quota: fixed or rolling windows with atomic reservation, bounded burst policy and per-route overrides.

## Current implementation boundary

The current policy supports metadata validation, tenant/platform request evaluation, constant-time digest comparison, quota-snapshot evaluation and optimistic revocation. It does not generate secrets, persist records, reserve quota atomically, integrate with the gateway or provide the developer portal.


## Input-shape hardening follow-up

The credential policy now accepts only enumerable own data properties for strict records. Scope arrays must be ordinary dense arrays with no extra/symbol keys, holes, accessors or duplicate scopes. Validation copies the scopes and quota into an immutable snapshot before request evaluation, preventing a caller from mutating a previously validated array/quota object. This remains an in-memory policy boundary; durable registry reads must map database documents into this validated shape.
