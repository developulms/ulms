# Frontend contract-test foundation — Phase 114

## Changes

- Added an `apps/web` test script using Node's built-in `node:test` runner; no third-party test dependency or lockfile change is required.
- Added frontend contract tests for the canonical module catalogue: 91 unique IDs, 7 in-progress/84 planned statuses, 16 workstreams, valid dependency references, no self/duplicate dependencies and complete acceptance metadata.
- The root `pnpm -r --if-present test` command now discovers and runs the web package tests alongside the API suite.

## Scope and limitations

This is the first frontend test harness increment, not a claim that the recovered component test suite has been restored. The nine recovered frontend test files identified in Phase 111 remain to be adapted to the current component props, authenticated request client, tenant-context model and current test dependencies. Add component, accessibility, interaction and browser acceptance tests in subsequent increments.

## Verification

The exact PR head must pass frozen-lockfile installation, workspace typecheck, production/PWA build, the full recursive test suite, CodeQL, dependency review and repository governance.
