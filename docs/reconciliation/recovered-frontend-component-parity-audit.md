# Recovered frontend component and test parity audit

**Baseline:** recovered `helloinnovators4/ulms` and development `developulms/ulms`, compared 2026-12-11.  
**Scope:** React/TypeScript source and frontend tests under `apps/web/src/`.  
**Status:** source-level migration mostly identified; interaction-test parity and Gradebook workflow parity remain incomplete.

## Source inventory comparison

The recursive source-tree comparison found 24 original TypeScript/JavaScript source and test paths and 23 in the development repository. The original-only paths are:

| Original path | Development counterpart / disposition | Parity assessment |
|---|---|---|
| `WorkspaceNavigation.tsx` | `workspace-navigation.mjs`, `workspace-navigation.test.mjs`, navigation registry in `App.tsx`, and `RoleWorkspace.tsx` | The filtering/data logic and navigation rendering were decomposed. Continue checking group ordering, role visibility, destination completeness and keyboard/accessibility behaviour against the original. |
| `PlannedWorkspace.tsx` | `DomainWorkspace.tsx`, `module-catalog-data.ts`, and module/coverage tests | The generic workspace shell was replaced by a catalogue-driven domain workspace. Verify every original destination's description, status and implementation-boundary messaging remains represented. |
| `auth/OidcSessionProvider.tsx` | `auth-client.ts`, `oidc-id-token.mjs`, and `oidc-id-token.test.mjs` | Authentication was refactored from a React context provider to application-managed session state. JWT signature/claims tests exist; callback/session lifecycle tests require explicit parity coverage. |

These files are not to be copied back wholesale. Their behaviour and security guarantees are to be preserved in the current architecture.

## Original UI interaction tests requiring parity review

The recovered repository contains these component-level tests that are not present under the same paths in the development repository:

- `App.spec.tsx`
- `GradebookWorkspace.test.tsx`
- `MacAuthorizationPolicyConsole.test.tsx`
- `MacDemoDataConsole.test.tsx`
- `MadOperationsOverview.test.tsx`
- `StudentReleasedResultsWorkspace.test.tsx`
- `TenantDemoFixtureConsumer.test.tsx`
- `auth/OidcSessionProvider.test.tsx`
- `ui/Primitives.spec.tsx`

The development repository has a broader set of Node-based contract, filtering, navigation, and workflow tests (30 frontend `.test.mjs` files at comparison time). Those tests provide useful coverage but do not automatically replace component rendering, user-interaction, accessibility, and state-transition tests from the recovered repository.

## Confirmed security regression found during reconciliation

The original OIDC provider tests explicitly require state validation before accepting an identity-provider error callback. The current `auth-client.ts` previously removed the pending transaction and immediately surfaced `error=...` without validating the returned state. The fix and regression tests are tracked in PR #269. Do not treat this parity item as complete until that PR's required checks pass and it is merged.

## Gradebook workflow parity

The recovered `GradebookWorkspace.test.tsx` exercises roster loading, verified student identity display, draft score entry, moderation submission and rejection, and result workflows. The current development Gradebook only has the assessment setup/opening slice and explicitly marks roster, moderation, grading and results as API-pending. The recovered capabilities must be implemented against the current tenant-context, authorization, MongoDB transaction, outbox and audit architecture; old routes and client-supplied tenant headers must not be copied blindly.

The detailed endpoint and backend parity inventory is maintained in [recovered-gradebook-parity-audit.md](./recovered-gradebook-parity-audit.md).

## Required next work

1. Port the original OIDC callback/session lifecycle tests to the current `auth-client` design, including error callback state validation, expiry, issuer mismatch, storage cleanup and sign-out.
2. Restore Gradebook roster and identity projection with separate permission boundaries; then draft score entry, submission, moderation, grading schemes, immutable result snapshots and controlled release.
3. Add component-level interaction and accessibility tests for MAC policy, MAC demo-data, MAD, student results, tenant fixtures, application navigation and shared UI primitives.
4. Compare the recovered navigation destinations and scope descriptions against all 91 canonical module IDs. A destination existing in navigation is not module completion.
5. Update the frontend coverage matrix and relevant interface documentation with each verified capability; do not mark a module complete without working API contracts and acceptance tests.

## No-omission rule

A file-level difference is not itself proof of lost functionality. Every original-only file must be classified as migrated, superseded, intentionally retired with rationale, or outstanding. Every recovered user-visible workflow and test invariant must have an explicit counterpart and acceptance evidence before parity is declared.
