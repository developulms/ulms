# Repository recovery and reconciliation audit — 2026-12-13

## Purpose

Record the current, independently inspected state of the recovered original repository and the active implementation repository. This is an inventory checkpoint, not a claim that the two repositories are already reconciled or that product modules are complete.

## Repositories inspected

| Role | Repository | Default branch | GitHub repository size |
|---|---|---|---:|
| Active implementation | https://github.com/developulms/ulms | main | 3,673 KB |
| Recovered original | https://github.com/helloinnovators4/ulms | main | 3,097 KB |

Both repositories are accessible through their respective authorized GitHub connections. The active implementation repository is retained as the working target; the recovered original remains a source of implementation, documentation, tests, and design history. Do not overwrite either repository or discard unique content during reconciliation.

## Recursive Git tree inventory

The following counts come from recursive Git tree responses on 2026-12-13. They count tree entries (files and directories) and are not counts of source files alone.

| Inventory measure | developulms/ulms | helloinnovators4/ulms |
|---|---:|---:|
| Total tree entries | 547 | 392 |
| Entries under `apps/` | 174 | 196 |
| Entries under `docs/` or `DOCS/` | 120 | 178 |
| Entries under `apps/web/` | 174 | 47 |
| Entries under `tests/` | 1 | 0 |

The directory conventions differ: the active repository uses `docs/`, while the recovered original uses `DOCS/`. The original also has a different API layout (`apps/api`), while the active repository uses `services/api`. A path-only comparison would therefore misclassify renamed or relocated work as missing. Reconciliation must compare file purpose, content, implementation, tests, and history—not just matching paths.

## Active repository implementation evidence

The active repository contains a React 19, TypeScript, Vite, Tailwind and PWA web application under `apps/web`, and a NestJS API under `services/api`. The web source includes role workspaces, academic workspaces, the module catalog, MAC demo-data/authorization/audit/environment consoles, MAD operations overview, tenant fixture consumption, OIDC client logic, and focused browser/workspace contract tests.

The API source currently exposes the following domain areas in its source tree: academic, admissions, authentication, authorization, common, database, events, platform administration, system workers, and tenancy. This is evidence of implemented foundations and selected domain verticals, not evidence that all 91 product modules have operational APIs.

The current tenant demo-fixture UI calls `GET /tenant/demo-fixtures/:datasetId` with a bearer token and tenant selection hint. The UI explicitly treats the tenant header as untrusted and expects the API to independently verify identity, membership, dataset availability, and policy. The API source tree inspected at this checkpoint has no tenant demo-fixture controller/module. Recent merged work reset fixture state across tenant/session changes and documented that the backend route is still missing. This is a concrete vertical-integration gap for a subsequent implementation increment.

## Canonical module accounting

The active repository's module register and roadmap identify 91 atomic product modules across 16 product-domain groupings. The latest recorded accounting (2026-12-12) is:

- 11 in progress
- 80 planned / not started
- 0 fully implemented
- 0 verified
- 91 remaining, including in-progress work

These are the repository's recorded planning statuses, not a fresh independent acceptance of every module. Do not count workstreams or workspace navigation entries as product modules. A module may move to implemented or verified only when its module-specific implementation, API/events, authorization and tenant boundaries, UI, acceptance tests, operational documentation, and evidence satisfy its recorded criteria.

## CI checkpoint

The active repository's main head at inspection was `f65cd36bb54a8c70eb82ce8d542bbaefb4afc9ca`. GitHub Actions reported the following completed successfully on that exact head:

- ULMS continuous integration
- Repository governance
- CodeQL

The recovered original's latest inspected workflow set also reported success on commit `5b2d5eefdd3fe52c89bf89f2b0048d245ad63b11` (ULMS CI, CodeQL, dependency vulnerability audit, and repository governance). These results are point-in-time CI evidence; they do not prove production readiness or live external-service acceptance.

## Reconciliation rules and next actions

1. Preserve the active repository's current main history and approved architecture/interface.
2. Inventory the recovered original's complete `DOCS/`, frontend, API, scripts, tests, configuration, and Git history.
3. Map each recovered artifact to its active-repository counterpart by purpose and behavior; classify as identical, equivalent under a new path, missing, superseded, or conflicting.
4. Port only missing, still-valid work. Preserve provenance and update documentation under `docs/`.
5. Reconcile module-by-module against the canonical 91-row catalog. Do not inflate completion counts from scaffolds, placeholder routes, navigation, or UI-only surfaces.
6. Prioritize operational vertical slices and their API/UI/security/tenant isolation/replica-set tests. The tenant demo-fixture backend route is one explicitly identified gap; implement it only with MAC-governed TEST/SANDBOX data, fail-closed authorization, immutable tenant context, audit evidence, and no production seeding.
7. Re-run exact-head CI, governance, CodeQL, and dependency checks for each delivery. Merge only eligible, non-draft PRs whose required checks pass.

## Limitations

This checkpoint does not yet contain a content-level diff of every file in both repositories, a complete historical commit/PR crosswalk, a live production identity-provider acceptance, a production MongoDB failover exercise, or a full 91-module acceptance run. Those remain explicit reconciliation and release-readiness work.


## Snapshot refresh — 18 December 2026

The 13 December inventory above is historical. The fresh 18 December recursive-tree comparison is recorded in [the recovered repository reconciliation inventory](../repository-reconciliation/legacy-helloinnovators4-inventory-2026-12-16.md). Current counts are 825 active / 398 recovered tree entries, 772 active / 380 recovered file blobs, 29 shared blob paths, 743 active-only paths and 351 recovered-only paths (14 frontend, 151 legacy API, 182 documentation and 4 other). The active API uses `services/api/`; the recovered API uses `apps/api/`.

The 91-module catalogue remains 11 in progress, 80 planned, 0 fully implemented and 0 verified. Path counts are not functional parity. Every recovered-only source/document still requires a content-level disposition, and the complete 91-to-32-to-38 crosswalk and production acceptance remain separate work.
