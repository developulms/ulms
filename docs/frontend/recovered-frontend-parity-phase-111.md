# Recovered frontend parity and outstanding scope — Phase 111

## Purpose

Record the frontend artifacts found in the recovered `helloinnovators4/ulms` repository and reconcile them against the active `developulms/ulms` application. This is an implementation inventory, not a completion claim.

## Recovered artifacts and disposition

| Recovered artifact | Active repository disposition | Remaining action |
|---|---|---|
| `MacDemoDataConsole.tsx` | Migrated and integrated in Phase 106 | Continue acceptance against real privileged APIs and MAC-managed non-production datasets. |
| `MacAuthorizationPolicyConsole.tsx` | Migrated and integrated in Phase 106 | Continue policy API and approval-flow acceptance. |
| `MacPlatformAuditConsole.tsx` | Migrated and integrated in Phase 106 | Continue integrity-verified audit API acceptance. |
| `MadOperationsOverview.tsx` | Migrated and integrated in Phase 106 | Continue authenticated aggregate API and operational-data acceptance. |
| `ui/Primitives.tsx` | Reconciled into active shared UI | Continue accessibility and responsive acceptance. |
| `GradebookWorkspace.tsx` | Active version retains assessment list/create/open workflows; recovered version contains materially broader workflows | Restore the additional workflows only alongside verified API contracts and tenant-scoped backend support. |
| `StudentReleasedResultsWorkspace.tsx` | Active version uses the authenticated request client, active-tenant context, subject-bound released-results API and integrity-checked cursor pagination | Continue browser-level acceptance and broader student records/transcript workflows; do not conflate released-result history with a complete transcript module. |
| `WorkspaceNavigation.tsx` | Navigation responsibilities are represented by active `App.tsx` navigation and `DomainWorkspace.tsx` | Verify every recovered destination is represented in the canonical 91-module navigation. |
| `PlannedWorkspace.tsx` | Its honest API-pending and non-completion messaging is represented by active `DomainWorkspace.tsx` | Keep all unconnected workflows explicitly marked as pending. |
| `auth/OidcSessionProvider.tsx` | Active OIDC flow is implemented through `auth-client.ts` and the application session state | Compare security properties and preserve the active in-memory-token and tenant-context boundaries. |
| `TenantDemoFixtureConsumer.tsx` | Not present in the active frontend | Reconcile only after confirming the corresponding tenant fixture API, membership checks and audit contract exist. |

## Recovered Gradebook workflow scope

The recovered Gradebook UI includes additional capabilities not present in the active Gradebook screen:

- Active course roster and separately authorized student identity projection.
- Draft score entry against an opened assessment.
- Assessment submission for independent moderation, approval/rejection, publication and authorized reopening.
- Versioned grading schemes with draft, activation and retirement lifecycle.
- Weighted course-result calculation.
- Immutable result snapshots and paginated snapshot history.
- Current institutional release state and integrity-verified release-event history.
- Separate release, supersession and revocation decisions with reason and idempotency key.
- Staff-facing student academic history and currently released result history.

The active API currently exposes assessment listing, draft assessment creation and opening. The remaining operations must not be presented as working until their backend endpoints, permission contracts, transactional/audit behavior and integration tests are implemented. The recovered UI is a source of requirements and implementation material, not proof that those APIs exist.

## Recovered frontend test inventory

The recovered repository contains these frontend test files that are not present in the active `apps/web/src` tree:

- `App.spec.tsx`
- `GradebookWorkspace.test.tsx`
- `MacAuthorizationPolicyConsole.test.tsx`
- `MacDemoDataConsole.test.tsx`
- `MadOperationsOverview.test.tsx`
- `StudentReleasedResultsWorkspace.test.tsx`
- `TenantDemoFixtureConsumer.test.tsx`
- `auth/OidcSessionProvider.test.tsx`
- `ui/Primitives.spec.tsx`

The active web package now includes a dependency-free Node `node:test` harness and contract tests for module catalogue, academic administration, calendar policies, Gradebook, released-results pagination, role workspaces, OIDC token validation and faculty navigation. Continue adapting the nine recovered component tests to current component props, authenticated request client and tenant-context model; add browser-level, accessibility and full journey acceptance. Do not copy obsolete tests unchanged where their old prop or endpoint contracts differ.

## Completion rules

1. Preserve all recovered requirements and useful implementation material; do not overwrite the approved active architecture with older navigation or authentication designs.
2. Keep the 91-module catalogue as the canonical module register.
3. Distinguish navigation/workspace foundations from operational workflows.
4. Do not fabricate API responses, student data, demo data or successful mutations.
5. Every restored workflow must have API contract, authorization, tenant-isolation, audit and failure-state coverage before it is marked operational.
6. Keep this inventory synchronized as each recovered item is migrated, replaced or retired with an explicit reason.


## Subsequent active-frontend delivery

- **Phase 117 / PR #216:** a dedicated Faculty Workspace now groups teaching, assessment, Gradebook, calendar and academic responsibilities. Destinations without domain APIs remain explicitly marked as workspace foundations.
- **Phase 118 / PR #217:** dedicated Academic Administration, University Management and Platform Operations role workspaces were added. MAC/MAD destinations remain visible without inventing operational metrics or writes.
- **Phase 119 / PR #218:** academic calendar policy authoring, draft editing, publishing, retirement and immutable audit-history browsing are connected to the existing tenant-scoped API.
- **Phase 121 / PR #221:** academic calendar term dependencies can be listed, registered and released with reasoned audit events; reads are tenant-scoped and bounded.
- **Remaining:** the recovered Gradebook's roster, score-entry, moderation, grading-scheme, result-publication, transcript and revocation workflows still require backend API contracts and full acceptance. Admissions, enrolment, course catalogue, curriculum, timetable, attendance, learning content, finance, library, communications, student/staff records and the full MAC/MAD operational APIs are not complete.
