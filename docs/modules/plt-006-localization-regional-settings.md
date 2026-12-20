# PLT-006 — Localization and regional settings

**Status:** In progress — policy foundation only.

## Scope

Establish explicit, validated tenant regional settings for locale, time zone, currency and academic-calendar conventions. This module is a shared platform dependency; date, time and money presentation must not infer a tenant's settings from the browser or server host.

## Implemented increment

- Pure API policy canonicalizes one BCP 47 locale.
- Validates a runtime-supported IANA time zone and ISO 4217 currency code.
- Validates academic-year start month/day (including leap-day boundaries) and week-start convention.
- Returns deeply immutable normalized settings.
- Focused Node test coverage for valid values, malformed input and boundary conditions.

## Acceptance still outstanding

- Tenant-scoped MongoDB Native persistence, strict schema validator and unique tenant configuration index.
- Versioned configuration lifecycle, optimistic concurrency, audit and transactional outbox.
- Authorized tenant administration APIs and integration with academic calendar, finance, reporting, notifications and frontend formatting.
- Consistent server/client date, time, number and currency formatting without host-locale fallbacks.
- Migration, cross-tenant denial, replica-set, HTTP and browser end-to-end acceptance.
- MAC governance for platform defaults and tenant overrides, with MAD visibility for configuration health.

This increment does not persist settings, change tenant defaults, or claim runtime adoption. Keep PLT-006 In progress until all acceptance gates pass.
