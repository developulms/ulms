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


## Initial semantic review of original-only frontend paths

A targeted source inspection compared representative original-only React components with the active development frontend. Several original-only files are **supersession candidates**, not automatic port requests:

| Original-only original component | Current development equivalent / evidence | Disposition |
|---|---|---|
| `AcademicCalendarWorkspace.tsx` | The active `App.tsx` contains tenant-scoped calendar list/create/update, term lifecycle, revision history/restore and cancellation workflows; `AcademicCalendarPolicyWorkspace.tsx` is a separate policy-management screen. The API exposes `academic/calendars` and policy routes. | Likely superseded/integrated. Compare full interaction/test coverage; do not copy the older component over the active implementation. |
| `AcademicStructureWorkspace.tsx` | `DomainWorkspace.tsx` provides the broad academic-structure domain navigation; the active app has dedicated organization, curriculum, resource and term-dependency routes. | Likely superseded by more granular current workspaces. Verify each tab/workflow against the original tests. |
| `StudentPortalWorkspace.tsx` | `StudentPortalNavigation.tsx` and `student-portal-navigation.mjs` provide current destination rendering and route resolution. | Likely refactored; compare destination IDs, readiness states and tests. |
| `StudentRecordsWorkspace.tsx` | Active app routes registrar enrollment and student self-registration through dedicated `EnrollmentWorkspace.tsx` and `StudentEnrollmentWorkspace.tsx`. | Likely decomposed; confirm both role journeys and accessible tab semantics. |
| `ModuleCatalogWorkspace.tsx` | `ModuleCatalog.tsx` plus `module-catalog-data.ts` and `domain-module-filter.mjs`. | Likely superseded; compare filter semantics, detail content, keyboard support and test coverage. |
| `MacPlatformGrantInventory.tsx` | `MacGrantInventoryPanel.tsx`, `mac-grant-inventory-contract.mjs` and dedicated workspace tests. | Likely refactored; compare cursor pagination, expiry state, session invalidation and grant status coverage. |

The current frontend tree also contains dedicated calendar-policy, term-dependency, timetable, admissions, curriculum, enrollment, gradebook, library, device, MAC/MAD and student profile workspaces. This is stronger evidence of decomposition than simply matching filenames. However, source inspection is not visual/browser acceptance; these candidates remain unaccepted until their original tests and user-visible workflows are mapped to active tests and exercised.

### Priority semantic review checklist

1. Compare all 33 original-only `apps/web/` paths against current components and tests. Do not assume a test with a different filename proves equivalent coverage.
2. Compare the 205 original-only `apps/` paths, especially the 172 original-only API paths, against the active `services/api/` tree by route, permission, DTO validation, persistence/index/migration, tenant scope, audit/outbox and negative tests.
3. Inspect all 201 uppercase `DOCS/` files and their linked assets. Retain unique architecture diagrams, screenshots, traceability and historical phase evidence.
4. Review all 49 shared-but-different blob paths, prioritizing `apps/web/src/App.tsx`, `AdmissionsWorkspace.tsx`, `GradebookWorkspace.tsx`, `MacAuthorizationPolicyConsole.tsx`, `MadOperationsOverview.tsx`, `StudentReleasedResultsWorkspace.tsx`, `WorkspaceTabs.tsx` and `styles.css`.
5. Record each disposition with reviewer, evidence, target module IDs and PR/commit. No file is considered reconciled merely because a similarly named current component exists.


## Fresh mainline recheck — 23 December 2026

The comparison was rerun after the development repository merged PR #1058. The original mainline head remains `85db1bcd1f0e051bd49ed21b1ad7f7f09cb57da7`; the development mainline head is now `b27ce10333bffd3ea7bf82a76f7dc50a4dfb0c55`.

| Measure | Development | Original |
|---|---:|---:|
| Recursive tree entries (including directories) | 1,233 | 530 |
| Blob/file entries | 1,160 | 505 |
| Blob paths shared | 93 | 93 |
| Shared paths with identical blob SHA | 44 | 44 |
| Shared paths with different blob SHA | 49 | 49 |
| Development-only blob paths | 1,067 | 1,067 |
| Original-only blob paths | 412 | 412 |
| Blob-path Jaccard similarity | 5.92% | 5.92% |

The 1,233/530 figures count all recursive tree entries, including directories; the 1,160/505 figures count blobs only. The 93/44/49/1,067/412 path comparison is blob-only and matches the exhaustive path inventory in the companion research file. The merged documentation-count correction changed an existing file but did not add/remove blob paths, so the previously generated 412-path original-only and 49-path divergent-shared inventory remains path-complete for these heads.

The canonical module catalogue paths are:
- Development: `docs/modules/catalog.md` — 91 rows, 91 In progress, 0 Planned.
- Original: `DOCS/ULMS-91-Module-Catalog.md` — 91 rows, 91 In progress, 0 Planned.
- Original's lowercase `docs/modules/catalog.md` is a separate historical delivery snapshot with 75 In progress / 16 Planned, not the canonical current primary catalogue.

The two canonical catalogues have 91 rows each; 85 rows have identical content and six evidence rows differ (PPL-001, PPL-002, PPL-003, FIN-002, FIN-003, FIN-006). All 91 remain In progress; neither catalogue reports a whole module verified complete.
