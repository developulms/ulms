# Repository tree reconciliation — 2026-12-23

## Executive finding

The recovered `helloinnovators4/ulms` and active development `developulms/ulms` repositories are both reachable through the connected GitHub accounts, but their default-branch trees are **not synchronized**. A fresh recursive Git tree comparison shows substantial structural divergence. Repository access permissions do not establish content parity.

## Snapshot and method

Compared the complete recursive Git trees for the `main` branches using GitHub's Git Trees API on 2026-12-23. Both responses reported `truncated=false`.

| Measure | `developulms/ulms` | `helloinnovators4/ulms` |
|---|---:|---:|
| Main tree SHA | `4d0e42a410c8564b4e933bea5b14add7bdb3800d` | `85db1bcd1f0e051bd49ed21b1ad7f7f09cb57da7` |
| Blob/file paths | 1,160 | 505 |

Path-set comparison:

- 93 paths occur in both trees.
- 44 of those shared paths have identical blob SHAs.
- 49 shared paths have different blob SHAs.
- 1,067 paths occur only in `developulms/ulms`.
- 412 paths occur only in `helloinnovators4/ulms`.
- Jaccard similarity of the two blob-path sets: 0.059 (5.9%).

These are path/blob identity measurements, not a semantic code-equivalence score. Renames, generated files, content quality, branch history, and runtime behavior require separate analysis.

## Structural differences observed

- The development repository has 1,160 blob paths, including substantial `services/`, `apps/`, `packages/`, `tests/`, `tooling/`, and lowercase `docs/` trees.
- The recovered original repository has 505 blob paths, including `apps/`, `DOCS/` (uppercase), a smaller lowercase `docs/`, and a different workflow set.
- The repositories share some frontend workspace and contract paths, but multiple shared application files differ by blob SHA.
- The development tree contains many API/service, infrastructure, integration, and governance paths not present at the same path in the original tree.
- The original tree contains legacy documentation and other files absent at the same path in the development tree.

## Reconciliation rules

1. Do not force-push, mirror, or overwrite either repository wholesale.
2. Treat `developulms/ulms` as the active implementation candidate for the current 91-module work programme, while preserving the recovered original as an independent source of potentially valuable history and artifacts.
3. Inventory original-only files and documentation, classify each as unique, superseded, duplicated, obsolete, or requiring porting, and review content before moving it.
4. For shared paths with differing blob SHAs, compare semantic changes and tests before deciding which version to retain.
5. Reconcile the uppercase `DOCS/` corpus with canonical lowercase `docs/` without losing document identifiers, historical evidence, or visuals.
6. Port accepted material in small, reviewable PRs, with tests and documentation links; do not mark module completion solely because files were copied.
7. After reconciliation, run independent CI and acceptance checks in both repositories and publish a new tree snapshot.

## Current status

- Both repositories are reachable and the connected accounts report write-capable permissions.
- This report records a tree-level discrepancy; it does not reconcile it.
- No repository-wide synchronization, bulk port, merge, deployment, or production release is claimed.
- The next concrete task is semantic inventory of the 412 original-only paths and the 49 shared-path content divergences, prioritized by frontend workstream and 91-module traceability.


## Frontend and legacy API inventory refinement

A second prefix-level inventory of the same complete trees found:

| Path family | Development repo | Original repo | Shared paths | Original-only | Development-only |
|---|---:|---:|---:|---:|---:|
| `apps/` | 299 | 277 | 72 | 205 | 227 |
| `docs/` | 320 | 14 | 12 | 2 | 308 |
| `DOCS/` | 0 | 201 | 0 | 201 | 0 |
| `.github/` | 10 | 4 | 3 | 1 | 7 |

The original repository's 205 unique `apps/` paths include an `apps/api/` tree with academic gradebook/result-release services, admissions controllers/services, communications notification services, MongoDB transaction/migration infrastructure, tenant-scoped collection utilities and security/authorization/audit components. The development repository organizes its API under `services/api/`, so path absence is not sufficient to conclude a feature is missing. These original API paths must be compared by domain behavior, data model, migration history, security boundary and tests against the corresponding development services before deciding whether they are superseded or require porting.

The original repository also contains 201 unique uppercase `DOCS/` paths, including a 91-module frontend traceability matrix and sequential `DOC-073` onward artifacts. These documents are not represented by matching paths in the development repository. Their content and linked visuals must be inventoried before any archival or consolidation decision.

The frontend tree comparison also found 72 shared `apps/` paths, 205 original-only paths and 227 development-only paths. Several shared frontend paths have different blob SHAs, including `apps/web/src/App.tsx`, `AdmissionsWorkspace.tsx`, `GradebookWorkspace.tsx`, `MacAuthorizationPolicyConsole.tsx`, `MadOperationsOverview.tsx`, `StudentReleasedResultsWorkspace.tsx`, `WorkspaceTabs.tsx` and `styles.css`. These are priority candidates for semantic diff and UI acceptance review; neither side should be copied over the other without preserving the stronger behavior and tests.

**No-omission reconciliation backlog:** (1) inventory all 205 original-only application paths, (2) classify original API files against current `services/api/` modules, (3) inventory all 201 uppercase legacy documents and any referenced visuals, (4) inspect the 49 shared paths with different blob SHAs, and (5) map accepted items to the 91-module catalog and 16 frontend workstreams before porting or archiving.
