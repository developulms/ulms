# Phase 173 — academic calendar policy form integrity

**Status:** implementation submitted for automated verification.

## Delivered
- Replaces unsafe direct date serialization with a typed policy payload builder that validates before calling `toISOString`.
- Validates policy code, name, IANA timezone and strict real effective dates.
- Validates academic-year boundary month/day, including month-specific day limits.
- Validates ordered term-count, duration and gap ranges, plus bounded registration and examination windows.
- Validates holiday codes, uniqueness, names and strict date ranges.
- Adds focused regression tests for invalid dates, impossible month boundaries, numeric rule ordering, duplicate holidays and invalid timezones.

## Security and integrity boundary
Client validation is defense-in-depth only. The API remains authoritative for tenant isolation, authorization, policy compatibility, publication conflicts, effective-date governance and audit. No sample policy records are created.

## Acceptance checks
- Invalid date input cannot throw during payload serialization or reach a mutation endpoint.
- Valid input is normalized and serialized deterministically.
- Term-rule and holiday validation fails closed before API mutation.
