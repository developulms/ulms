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
