# ULMS IndexedDB offline persistence — OFF-002

**Status:** In progress. This delivery slice establishes a restricted, tenant- and subject-scoped browser persistence primitive. It does not activate automatic caching of authenticated API responses.

## Storage contract

- Database: `ulms-offline-v1`, schema version 1.
- Object store: `approved-records`, with indexes for scope and expiry.
- Every write requires an explicit `createOfflineScope(tenantId, subjectId)` result. The tenant and authenticated subject form the composite storage scope and part of the record key.
- Reads verify the stored tenant, subject, scope, collection and record key again; mismatched records are not returned.
- Supported collections are allowlisted: `course-content`, `course-outline`, `academic-calendar`, and `library-metadata`.
- Persisted record fields are allowlisted. Credentials, personal identifiers, contact information, grades, results, transcripts, assessments, submissions, payments and other unapproved fields are rejected; common email/phone-like strings are also rejected.
- Records are bounded to 512 KiB and expire after a caller-selected TTL of at most seven days (default 24 hours).
- Expired records can be purged; a caller can remove one record or clear exactly one tenant/subject scope.
- IndexedDB absence or failure is explicit. There is no localStorage fallback and no fabricated in-memory persistence.

## Device workspace integration

The Device workspace reports whether the IndexedDB schema can be opened. Initializing the schema does not write user data. The interface displays the allowlisted categories and clearly states that no records are cached automatically.

## Security and privacy boundaries

This module does not claim encryption at rest. Browser-origin storage may be inspected by scripts executing in the same origin and may be evicted by the browser. Do not store sensitive or regulated data in this store. A future encryption/key lifecycle must be designed with authenticated device binding, rotation and revocation before any sensitive cache is considered.

The field and contact-pattern checks are defense-in-depth, not a complete personal-data classifier. Every future cache consumer must use a reviewed server response contract that excludes personal, confidential and regulated data; do not rely on these checks to sanitize arbitrary text. Callers must obtain the tenant ID from the trusted authenticated session and the subject ID from the verified session, never from user-editable form input. On logout, tenant switch, account switch or session revocation, the caller must clear the exact previous scope. This first slice exposes the scope deletion primitive but does not yet wire every lifecycle event to it.

## Remaining acceptance

- Wire authenticated scope creation into approved read-only API consumers only; never cache arbitrary API responses.
- Add a browser IndexedDB integration suite that exercises transaction behavior, expiry, scope isolation and schema upgrades.
- Wire logout, tenant switch, account switch and revocation to exact-scope deletion, including interrupted/offline cleanup behavior.
- Design and verify encryption/key lifecycle and trusted-device binding before allowing sensitive data.
- Complete offline browser E2E and quota/eviction tests across supported browsers.

**Acceptance statement:** the restricted IndexedDB storage primitive and device readiness display are implemented. OFF-002 remains In Progress until consumer integration, lifecycle cleanup and browser acceptance evidence are complete.
