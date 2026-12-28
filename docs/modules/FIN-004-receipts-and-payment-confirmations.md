# FIN-004 — Receipts and payment confirmations

## Purpose
Issue immutable, tenant-bound receipts only after a payment has been authoritatively verified as successful. A receipt is evidence of a settled transaction; it is not itself a payment authorization or a substitute for the financial ledger.

## Initial implementation slice
- Added a pure receipt policy that accepts only a successful settlement state and requires provider reference, provider event UUID, verification provenance and canonical settlement timestamp.
- Binds the receipt to tenant, invoice, payment attempt, institutional issuer, amount in integer minor units and ISO currency code.
- Requires a unique receipt identity and bounded receipt number supplied by the trusted issuing workflow.
- Enforces one canonical UTC timestamp representation (`YYYY-MM-DDTHH:mm:ss.sssZ`) consistently with JavaScript `toISOString()` output.
- Rejects pending/failed/cancelled/expired payments, malformed provenance, unsafe monetary values, invalid timestamps, issue-before-settlement, unknown/sensitive fields and accessor-backed objects.
- Returns frozen receipt and settlement objects to prevent in-process mutation.

## Security and accounting boundaries
- The pure policy does not independently verify provider signatures. The caller must first validate raw callback bytes and signature/timestamp through INT-002, bind the event to the tenant/provider/attempt through INT-004, and persist the verified settlement state.
- The policy does not make provider calls, reserve funds, persist receipt records, post ledger entries or claim that funds are settled merely because a browser submits a success flag.
- Receipt persistence must use tenant-scoped MongoDB collections, strict validators and unique indexes for tenant/receipt ID, tenant/receipt number and source payment attempt.
- Receipt issuance and the related audit/outbox event must be atomic. Repeated issuance for the same settled attempt must return the existing receipt or a deterministic conflict; it must never issue duplicate confirmations.
- Corrections must be represented by a governed void/reissue or credit-note workflow with immutable history; never mutate an issued receipt in place.
- Store no card PAN, CVV, provider secrets or unnecessary payment credentials in receipt documents.

## Required next implementation
1. Add authenticated tenant-scoped receipt issuance and retrieval services, deriving tenant context from trusted identity.
2. Integrate with FIN-003 and INT-004 persisted successful settlement records; do not accept client-authored settlement evidence.
3. Add MongoDB migration, strict validator, unique indexes and transactional receipt/audit/outbox persistence.
4. Add permissioned receipt download/rendering with privacy-safe redaction and tamper-evident verification metadata.
5. Add replica-set HTTP tests for cross-tenant access, duplicate issuance races, rollback, replay and authorization.
6. Add browser journeys, accessibility tests, retention policy, operational monitoring and provider sandbox evidence.

## Acceptance boundary
This is a policy-only implementation increment. FIN-004 remains **In progress** in the canonical 91-module register until its persisted service, authenticated API, user workflow, audit/outbox, replica-set and browser acceptance criteria pass. A green policy test does not constitute a completed receipt module.
