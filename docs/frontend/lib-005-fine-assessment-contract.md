# LIB-005 frontend fine-assessment contract

This increment defines a strict response validator for the server-calculated fine shape in the LIB-005 policy foundation.

## Client boundary

- Fine calculations and policy selection remain server-owned.
- Amounts are integer minor currency units; the client must not calculate, round or post a ledger charge.
- The response must have the exact versioned schema, valid identifiers, canonical UTC instants, chronological consistency, supported grace-period bounds, safe integer amounts and ISO-style three-letter currency code.
- Client-supplied tenant, patron, student, account, ledger-entry and waiver attribution fields are rejected.
- The amount must not exceed the uncapped daily-rate calculation; the authoritative server maximum cap is not inferred by the browser.

## Not yet implemented

This validator does not create an API endpoint, persist an assessment, issue a notice, waive a fine, post a finance ledger entry, or establish tenant/patron authorization. The authenticated library workspace and API integration must wait for the tenant-scoped service and its permissions, audit/outbox and idempotency contract. LIB-005 remains in progress.
