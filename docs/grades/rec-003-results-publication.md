# REC-003 — Results publication

## Delivered implementation evidence

The existing Gradebook result-publication path provides weighted course-result calculation from published assessments and the trusted active enrollment roster. It creates immutable SHA-256 integrity-protected result snapshots and maintains an append-only, idempotent decision ledger with explicit `RELEASE`, `SUPERSEDE` and `REVOKE` events. Each decision carries a reason, actor attribution, idempotency key, event-chain linkage and integrity hash; current release state is verified against the decision evidence and snapshot provenance.

Student account access is not inferred from enrollment identifiers. A registrar-authorized identity-link workflow binds a verified active student tenant account to one institutional student record. The authenticated `/academic/gradebook/me/released-result-history` endpoint resolves that link from the active tenant membership and returns only the current released results. Draft, unpublished, superseded and revoked results are excluded from student self-service. The Student Released Results workspace validates the response, handles cursor pagination, search/sort and CSV export, and clears protected data on tenant changes or session expiry.

## Existing acceptance coverage

The MongoDB replica-set HTTP integration test exercises result snapshot creation and integrity hashes; denial of release before identity linking; independent release approval; idempotent retries and conflicting idempotency keys; tenant isolation; current release state and append-only release history; student self-service through the trusted account link; supersession and revocation; exclusion of revoked results; and rejection of tampered snapshots. Frontend contract and lifecycle tests cover response validation, pagination, student workspace cleanup and export behavior.

## Remaining acceptance

- Exact-head CI must pass on the composed delivery branch.
- Institution-approved role/ABAC mappings for snapshot creation, release, supersede, revoke and student self-service must be reviewed.
- Full browser accessibility/E2E across lecturer, independent moderator, registrar and student personas.
- Integrate verified releases with REC-004 academic records, REC-005 transcripts, appeals and downstream institutional reporting.

REC-003 is **In progress**, not complete. Existing code on a draft dependency branch is evidence of an implementation slice, not a production release claim.
