# IAM-007 — Security and administrative audit trail delivery record

**Date:** 2026-12-20  
**Repository:** developulms/ulms  
**Branch:** `execution/91-module-planned-delivery-20261220`  
**Status:** In progress — not complete

## Delivered increment

- Added privileged `GET /platform/mac/audit/events` and `GET /platform/mac/audit/events/export` endpoints.
- Reads require an active `audit.read` grant; exports require the distinct `audit.export` grant.
- Both operations require recent signed OIDC MFA step-up and append integrity-hashed access-decision evidence transactionally.
- Bounds read pages to 50 records and exports to 500 records, restricts date windows to at most 90 days, and uses a canonical base64url timestamp/event cursor for stable pagination.
- Verifies each event's canonical SHA-256 integrity hash with timing-safe comparison before marking it verified.
- Returns a minimized public event projection rather than raw audit documents.
- Added a MAC audit console with date-range filtering, integrity status, local search over already-loaded verified events and a separately authorized export flow.
- Added replica-set HTTP acceptance covering separate read/export grants, bounded cursor pagination, event integrity, denied access and transactional access evidence.

## Remaining acceptance work

- Run and verify the live replica-set HTTP test on the exact current head.
- Add server-side actor, action, outcome, resource and tenant filters with strict bounded query plans and indexes.
- Add tamper-detection/alert workflows, retention/legal-hold policy, immutable archive and operational monitoring.
- Verify export redaction, audit access policy and browser accessibility/E2E.
- Reconcile audit event coverage across all 91 modules and confirm no privileged write path bypasses the common audit contract.

## Status rule

This is a privileged platform audit read/export increment, not a complete security audit programme. IAM-007 remains In progress until cross-domain event coverage, tamper alerting, retention, search and operational acceptance pass.
