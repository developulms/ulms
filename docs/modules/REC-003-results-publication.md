# REC-003 — Results publication

## Implemented increment
The Gradebook API creates append-only weighted course-result snapshots with SHA-256 integrity verification and supports idempotent RELEASE, SUPERSEDE and REVOKE events with actor, reason, provenance and linked event history. The student released-results workspace validates release history and supports filtered CSV export.

## Remaining acceptance
Official transcript integration, institutional release calendars and approval rules, communication and revocation propagation, legal retention, replica-set/browser/accessibility, load and production acceptance remain open.

**Status: In progress; this is not whole-module acceptance.**
