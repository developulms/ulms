# Student released-results pagination integrity — Phase 116

## Change

The student released-results workspace now tracks loaded snapshot identifiers in a ref-backed set rather than deriving duplicate detection from a render-captured `items` array. The tracker is cleared on a full history refresh and updated only after the current response passes validation and cursor-loop checks.

## Integrity behavior

- Reject a snapshot identifier already received on an earlier page.
- Reject duplicate identifiers within the incoming page.
- Fail closed if the tracking state or incoming identifier shape is malformed.
- Keep cursor-loop checks and request-sequence guards in place so stale responses cannot mutate a refreshed history.
- Keep student identity server-resolved; no client-supplied student ID is added to the request.

## Verification

The cross-page duplicate guard has dependency-free unit tests. Require exact-head typecheck, production/PWA build, full test suite, CodeQL, dependency review and repository governance before merge.
