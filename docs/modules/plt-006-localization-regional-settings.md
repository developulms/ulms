# PLT-006 — Localization and regional settings

**Status:** In progress — validated policy and formatting helpers only.

## Implemented increment
- Canonicalizes BCP 47 locale tags and validates supported IANA time zones and ISO 4217 currencies.
- Validates tenant academic-calendar year start month/day (including leap-day boundaries) and week-start convention.
- Rejects Proxy-backed, accessor, hidden, symbol-bearing and unsupported-prototype API policy records before reading caller-controlled properties.
- Returns deeply immutable normalized API settings.
- Provides browser-side locale/time-zone/currency normalization and formatting helpers for date-only academic dates, instants and monetary amounts.
- Date-only values are formatted as calendar dates without timezone day shifts.

## Acceptance still outstanding
- Tenant-scoped MongoDB Native persistence, strict schema validator and unique tenant configuration index.
- Versioned configuration lifecycle, optimistic concurrency, audit and transactional outbox.
- Authorized tenant administration APIs and integration with academic calendar, finance, reporting, notifications and frontend formatting.
- Consistent server/client date, time, number and currency formatting without host-locale fallbacks.
- Migration, cross-tenant denial, replica-set, HTTP and browser end-to-end acceptance.
- MAC governance for platform defaults and tenant overrides, with MAD visibility for configuration health.

This increment does not persist settings, change tenant defaults, or claim runtime adoption. Keep PLT-006 In progress until all acceptance gates pass.
