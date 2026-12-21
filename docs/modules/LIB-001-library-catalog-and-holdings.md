# LIB-001 — Library catalog and holdings

## Current implementation slice

The API foundation provides tenant-owned catalog records for books, journals, theses, media and digital materials.

- Authenticated tenant context and permission checks for catalog read/create.
- Strict MongoDB collection validation, unique tenant/accession index and tenant-scoped title/material indexes.
- Transactional record creation with an outbox event.
- Bounded input validation, duplicate-accession conflict handling, escaped text search and capped pagination.
- Migration `0054` is registered after the current mainline migration `0053`.

## Not yet delivered / acceptance gaps

- Physical holdings/copy inventory, barcode/asset identity and location/shelf management.
- Digital-resource entitlement/licence validation and provider links.
- Browser E2E, tenant-switch/error-path verification and WCAG 2.2 acceptance for the newly mounted library workspace.
- Update, withdraw, archive and full catalog metadata lifecycle.
- Fine-grained permission provisioning and audited administrative workflows.
- Replica-set HTTP tenant-negative tests, concurrent uniqueness tests, browser E2E and WCAG 2.2 acceptance.
- Integration with circulation, holds, reservations, fines and student/staff identity.

LIB-001 is **In progress**, not accepted. The API and responsive catalog workspace are a foundation, not complete catalog-and-holdings management.
