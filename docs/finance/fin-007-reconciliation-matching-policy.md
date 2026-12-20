# FIN-007 deterministic reconciliation matching policy

## Delivered policy boundary

`services/api/src/finance/reconciliation-policy.ts` defines a pure, read-only preview policy for normalized provider settlement lines and trusted source records. It deliberately does not connect to a provider, infer tenant ownership, approve a reconciliation batch, or post ledger entries.

## Matching rules

A settlement line is eligible for an exact match only when provider identity, provider account reference, provider transaction reference, currency, direction and integer minor-unit amount all agree. The policy classifies unmatched references, ambiguous source references, currency mismatches, direction mismatches, partial settlements and amount mismatches as explicit exceptions. Multiple distinct settlement lines sharing a provider transaction reference are aggregated before comparison, so legitimate split settlements are supported. Duplicate line IDs and duplicate source record IDs are rejected; multiple source records for one provider reference are classified as ambiguous.

## Monetary rules

All amounts are positive safe integers in minor units. Totals are grouped by currency and sorted deterministically; different currencies are never added together. Arithmetic that exceeds JavaScript's safe integer range is rejected.

## Security and integration boundaries

Input objects are plain data records with strict allowlists. Tenant IDs, ledger posting fields, approval status and other security-owned properties are rejected. Callers must obtain the source records through authorized tenant-scoped services and provider adapters. This policy produces a `preview`, never an approved result.

## Verification

`services/api/test/reconciliation-policy.test.cjs` covers exact matches, all defined exception classes, deterministic per-currency totals, unsupported ownership fields, duplicate identifiers, safe-integer overflow and immutable preview output.

## Remaining FIN-007 work

This policy is not a complete reconciliation module. Persistent batch lifecycle, tenant-scoped storage, provider statement ingestion, transactional audit/outbox, maker-checker approval, immutable approved snapshots, report export, frontend workspace and replica-set acceptance remain outstanding.
