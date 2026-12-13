# Student released-results CSV download lifecycle — Phase 166

## Change

The student released-results workspace now defers revocation of the temporary CSV object URL until the browser has had an event-loop turn to consume the download request. The anchor is still removed immediately after its click; the object URL is released asynchronously.

## Why

Revoking an object URL synchronously in the same call stack as the anchor click can race browser download handling. Deferring cleanup avoids prematurely invalidating the download URL while still ensuring temporary browser resources are released.

## Scope and safeguards

- Export remains limited to the already loaded, validated, institutionally released result snapshots.
- Search and export scope remains disclosed in the workspace; this does not imply that unloaded pages are included.
- The CSV retains spreadsheet-formula neutralization and provenance columns.
- No academic data is sent to another service and no backend authorization behavior changes.

## Verification

A source-contract regression test asserts deferred URL revocation and prevents reintroduction of immediate cleanup after the download click. Repository CI, typecheck and build are required before merge.

## Remaining integration boundary

This is a browser download lifecycle correction, not a transcript-certification workflow. The printed student copy remains explicitly non-certified; official transcript issuance and institutional certification require their own authorized backend workflow.
