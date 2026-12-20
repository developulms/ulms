# LRN-004 — Student submission context integrity

## Implemented increment

The learning workspace now gives student submission mutations their own generation guard. A pending submission response is ignored after tenant/session invalidation, workspace teardown, or selection of a different assignment. Stale success and error responses cannot overwrite the currently visible learner workspace, and stale requests cannot clear the busy state of a newer operation.

## Security boundary

The guard protects client-side state integrity only. It does not replace server-side tenant scoping, course membership checks, assignment deadlines, idempotency, submission version checks, or durable audit records. The API remains authoritative for whether a submission is accepted.

## Verification

A source-level regression test asserts that submission mutations are invalidated with tenant/session lifecycle changes and assignment selection changes, and that stale completions cannot update UI state.

LRN-004 remains **In progress** pending authenticated HTTP and browser acceptance, server-side concurrency/idempotency guarantees, file-upload handling, and end-to-end learner/instructor workflows.
