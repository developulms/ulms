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
- Update, withdraw, archive and full catalog metadata lifecycle.
- Fine-grained permission provisioning and audited administrative workflows.
- Replica-set HTTP tenant-negative tests, concurrent uniqueness tests, browser E2E, tenant-switch/error-path verification and WCAG 2.2 acceptance for the mounted workspace.
- Integration with circulation, holds, reservations, fines and student/staff identity.

LIB-001 is **In progress**, not accepted. The API and responsive catalog workspace are a foundation, not complete catalog-and-holdings management.


### Catalog write-boundary hardening

Catalog creation snapshots a plain own-data-property payload before use, rejects unknown/caller-controlled fields (including tenant identity), rejects accessors and Proxy-backed records/arrays, and accepts only dense bounded creator/subject arrays. The service uses the validated detached snapshot for persistence and the transactional outbox. Regression tests cover tenant-field injection, throwing getters, proxy traps, sparse arrays and proxy-backed arrays. This hardens the catalog API input boundary; it does not complete holdings, circulation, tenant replica-set acceptance or end-to-end library lifecycle requirements.

\n\n### Circulation and holds proxy-boundary hardening\n\nThe circulation and hold policy parsers now reject Proxy-backed evidence before invoking reflection traps. This applies to request/evidence records, current lifecycle records, and the trusted FIFO queue array. Regression tests assert that hostile reflection traps are not executed. These deterministic policies still require transactional persistence, durable idempotency, and integration-level tenant authorization and acceptance.\n