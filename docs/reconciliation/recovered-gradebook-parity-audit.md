# Recovered repository parity audit: Gradebook frontend and API

**Audit date:** 2026-12-12  
**Development repository:** `developulms/ulms`  
**Recovered repository:** `helloinnovators4/ulms`  
**Scope:** Gradebook only. This is a verified comparison of repository files, not a claim that either implementation is production-complete.

## Executive finding

The recovered repository still contains the broader end-to-end Gradebook scope, including immutable result snapshots, controlled result release, supersession/revocation and student release history. The current development repository has now ported and merged the roster/identity, draft score, assessment lifecycle, versioned grading-scheme and active-scheme weighted-result mapping slices. Snapshot persistence and controlled official release/history remain the principal backend parity gaps.

The development repository uses the newer NestJS/MongoDB-native architecture. Its controller now exposes active course-offering discovery, assessment setup/opening, bounded trusted enrollment roster and separately permission-controlled identity projection, revision-protected draft score reads/writes, guarded submission, independent moderation, returned-work reopening, assessment publication, versioned course-offering grading-scheme lifecycle and weighted result calculation mapped to the explicitly active scheme. It deliberately does not yet claim immutable official result snapshots or student release history.

**No feature from the recovered repository should be considered preserved merely because the Gradebook navigation tabs exist.** The missing workflow capability must be ported deliberately into the current architecture, with new tenant-context, authorization, transaction/outbox, audit, schema and acceptance-test coverage.

## Evidence reviewed

### Recovered repository

- `apps/web/src/GradebookWorkspace.tsx` — full Gradebook workspace, including typed response validation and distinct workflow surfaces.
- `apps/web/src/GradebookWorkspace.test.tsx` — component tests for session/tenant-aware API requests, roster loading, assessment creation and score entry (additional tests continue beyond the excerpt reviewed).
- `apps/api/src/academic/gradebook.controller.ts` — route inventory below.
- `apps/api/src/academic/gradebook.service.ts` — tenant-scoped service workflows, authorization and audit coupling.
- `DOCS/ULMS-Phase-43-Academic-Gradebook-Foundation.md` — explicit original delivery boundary and API contracts.

### Development repository

- `apps/web/src/GradebookWorkspace.tsx` — active-offering discovery, assessment lifecycle, roster/identity, revision-protected draft scoring, moderation, publication, versioned grading-scheme management and mapped weighted-result preview are connected; immutable snapshots and official release remain outstanding.
- `services/api/src/academic/gradebook.controller.ts` — exposes the connected assessment, roster/identity, score-entry, submit/moderate/reopen/publish, grading-scheme and weighted-results routes; snapshot creation/history, controlled release/supersession/revocation and student history routes remain absent.
- `services/api/src/academic/gradebook.service.ts` — current MongoDB-native implementation for active offering checks, tenant-scoped assessment persistence, transactional weight validation and outbox events.
- `docs/frontend/91-module-frontend-coverage-matrix.md` — current frontend readiness and 91-module scope register.

## Endpoint parity matrix

| Capability | Recovered API route | Development API |
|---|---|---|
| List active course offerings | `GET /academic/gradebook/offerings` | Present; tenant-scoped, bounded safe display projection |
| List active enrolments | `GET /academic/gradebook/offerings/:courseOfferingId/enrollments` | Present; separate roster permission, tenant-scoped active child references, 200 bound, transactional actor-attributed outbox read event; enrollment IDs only |
| Project student identity | `GET /academic/gradebook/offerings/:courseOfferingId/enrollment-identities` | Present; separate identity permission, explicit active studentResourceId links, minimal display projection, fail-closed stale links, transactional actor-attributed outbox read event |
| Resolve authorized student identities | `GET /academic/gradebook/offerings/:courseOfferingId/student-identities` | Missing |
| List assessments | `GET /academic/gradebook/offerings/:courseOfferingId/assessments` | Present |
| Create draft assessment | `POST /academic/gradebook/offerings/:courseOfferingId/assessments` | Present |
| Open assessment | `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/open` | Present |
| Submit assessment | `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/submit` | Present; requires separate submit permission, complete valid active-roster score coverage and transaction/outbox guard |
| Approve/reject moderation | `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderate` | Present; independent reviewer, submitter cannot self-approve, reason-bound return and immutable moderation history |
| Reopen rejected assessment | `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/reopen` | Present; original submitter and separate permission, reason and expected revision |
| Publish assessment | `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/publish` | Present; only independently approved assessment with distinct submitter/moderator attribution |
| List grading schemes | `GET /academic/gradebook/offerings/:courseOfferingId/grading-schemes` | Present; tenant-scoped immutable version register |
| Create grading scheme | `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes` | Present; immutable draft versions and explicit grade-band validation |
| Activate/retire grading scheme | `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/activate`; `.../retire` | Present; one active version per offering, transactional activation/retirement and outbox evidence |
| List assessment entries | `GET /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/entries` | Present; separate score-read permission, bounded active enrollment projection, draft revision metadata, transactional actor-attributed outbox event |
| Save draft score | `PUT /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/entries/:enrollmentId` | Present; separate score-write permission, open-assessment and active-enrollment checks, maximum-score validation, optimistic revision, shared assessment serialization guard, score and outbox event in one transaction |
| Calculate course results | `GET /academic/gradebook/offerings/:courseOfferingId/results` | Present; published assessments and exact active-roster coverage, active scheme grade/point mapping, percentage-only when no scheme is active |
| Create/list result snapshots | `POST /academic/gradebook/offerings/:courseOfferingId/results/snapshots`; `GET .../results/snapshots` | Missing |
| Release/supersede/revoke results | `POST /academic/gradebook/offerings/:courseOfferingId/results/snapshots/:snapshotId/release` | Missing |
| Read released results and release history | `GET .../results/released`; `GET .../results/release-history` | Missing |
| Student released-result history | `GET /academic/gradebook/me/released-result-history` and student-resource history routes | Missing from current Gradebook controller; the student results workspace uses a separate supported route surface and must be audited independently |

The recovered controller also includes privileged student identity-link creation/revocation routes. Those are identity-governance operations, not ordinary Gradebook UI actions, and must not be reintroduced without the current platform's privileged-access, step-up authentication and audit controls. Current development Gradebook parity remains incomplete for immutable result snapshots, controlled release/supersession/revocation and student self-service history.

## Frontend parity

Phases 127–129 port the trusted roster, separate identity projection and revision-protected draft score entry. Phases 144–145 add guarded submission, independent moderation, immutable moderation history and controlled returned-work reopening. Phase 148 adds published-assessment weighted results; Phase 150 adds versioned course-offering grading-scheme lifecycle; Phase 151 maps weighted percentages to the explicitly active scheme and displays grade/grade point. Enrollment lifecycle coordination, immutable result snapshots and official release/history remain open.

The recovered Gradebook workspace defines and validates data contracts for:

1. Assessment records and lifecycle states.
2. Enrolment rosters and separately authorized student identity projections.
3. Grading schemes with version, status and ordered grade bands.
4. Course-result snapshots with assessment provenance and source hashes.
5. Controlled release intent, release state and append-only release history.
6. Student result history and release evidence.

The development workspace now has assessment listing and lifecycle, bounded enrollment roster, separate minimal identity projection, revision-protected score entry, independent moderation, publication, immutable versioned grading-scheme management and live mapped weighted-result preview. It must not be described as having immutable official result snapshots, controlled release/supersession/revocation or student release history until those capabilities are ported and accepted.

## Porting constraints

The recovered implementation is a functional reference, not a drop-in code source. The current development architecture differs materially:

- Current API uses `TenantContextService`, `TenantMongoCollectionFactory`, `AuthorizationService`, MongoDB transactions and `OutboxWriter`.
- Recovered API uses a different MongoDB database abstraction, tenant request context, authorization service and audit-event service.
- The current service verifies the active course-offering reference and writes a guard revision in the same transaction to serialize operations against offering lifecycle changes.
- The current API's authorization decorator and guards must remain authoritative; browser-supplied tenant identifiers or identity fields must never establish access.
- The recovered student identity projection deliberately separates enrolment membership from identity disclosure. Preserve that separation.
- Score entry must bind the assessment, enrolment and active course offering in one tenant; enforce finite score bounds and draft-only lifecycle.
- Submission/moderation/publication must be distinct, permission-checked lifecycle transitions with immutable decision evidence.
- Result snapshots must be immutable and provenance-bound. Release, supersede and revoke require idempotency, reason capture, integrity verification and auditable history.
- Student-facing released results must disclose only results authorized for the authenticated student; do not expose staff roster identities or unpublished snapshots.
- Every migrated workflow requires API integration tests against a replica set, negative tenant/authorization tests, transaction rollback tests and frontend component/browser acceptance tests.

## Recommended implementation sequence

1. **Roster and identity projection:** active enrollment roster endpoint and identifier-only UI are delivered in Phase 127. Explicit trusted enrollment-to-student links and a separately authorized minimal identity projection are delivered in Phase 128. Remaining: replica-set acceptance and lifecycle-level validation of identity link provisioning/revocation.
2. **Draft score entry:** bounded score-entry read/write APIs, accessible grade-entry grid, validation, save feedback and optimistic revision handling are delivered in Phase 129. Remaining: confirm production replica-set failover/retry behavior and coordinate future submission with the shared assessment serialization guard.
3. **Grading schemes and mapped results:** delivered in merged PRs #304 and #307, including versioned scheme lifecycle, active-band validation, transactional grade/point mapping, strict frontend response validation and mapped-results display.
4. **Assessment lifecycle:** delivered in Phases 144–145, including submit, independent moderation, returned-work reopening and assessment publication with audited actor/reason evidence.
5. **Immutable result snapshots:** still outstanding. Persist immutable source-bound snapshots with integrity hashes and source scheme provenance; add staff snapshot history UI.
6. **Controlled result release:** still outstanding. Implement release/supersede/revoke with idempotency, independent authorization, integrity checks and append-only history; connect student-facing official result history only after the backend route is implemented.
7. **Parity acceptance:** restore/adapt recovered component tests and add current-architecture API, replica-set and browser tests. Update the 91-module coverage matrix only after evidence passes.

## Status rule

This audit records **recovered capability identified; development parity incomplete**. It does not mark Gradebook complete and does not change the canonical 91-module catalogue. The Gradebook module remains in progress until all applicable workflows and acceptance criteria are satisfied.


## Recovered component-test parity

The recovered `apps/web/src/GradebookWorkspace.test.tsx` contains 36 component-level scenarios. They cover more than happy-path screen rendering:

- Verified OIDC session, bearer-token and tenant-header requirements.
- Assessment listing and draft creation; roster loading; enrolment-bound draft score entry.
- Independent moderation decisions and denial behavior.
- Weighted course-result calculation and authorization-denial behavior.
- Versioned grading-scheme listing, creation, immutable versions and active-band grade/point display.
- Immutable result snapshot creation, integrity hashes, verified history and cursor pagination.
- Separately permission-controlled student identity projections, safe joining to results, malformed projection rejection and tenant-change clearing.
- Student academic history and released results, cursor continuation, peer/internal-ID privacy, tenant changes during requests and stale-response suppression.
- Institutional release state/history, explicit release decisions, denied decisions, supersession, revocation, idempotent retry, post-commit refresh failure and stale-response suppression.

The development `apps/web/src` tree currently has no `GradebookWorkspace.test.tsx`; it has pure Node tests for Gradebook contracts, filters, tabs and assessment-input validation. The current web package runs `node --test src/*.test.mjs` and does not include the recovered Vitest/Testing Library component-test setup. Therefore the 36 recovered scenarios are **test requirements to adapt**, not tests that can be copied unchanged or counted as passing in the development branch.

### Required adaptation before parity acceptance

1. Establish a supported component/browser test harness for the current React 19 + Vite frontend, or use an existing repository-approved browser test stack if present.
2. Port each scenario to the current session and tenant-context client. Do not copy the recovered client pattern that lets the browser supply tenant identity unless the current authenticated tenant-selection contract explicitly requires it.
3. Keep identity projection tests separate from roster membership tests and assert that unverified identity fields never render.
4. Exercise tenant changes during in-flight requests and clear every tenant-scoped result, identity projection, moderation decision and release history.
5. Test pagination loops, duplicate IDs, malformed snapshots, integrity hashes, release idempotency and refresh-after-commit failure.
6. Run browser/component tests alongside replica-set API integration tests; a passing pure helper test is not evidence of workflow parity.

**Test parity status:** 36 recovered component scenarios identified; development component-test harness and scenario parity not yet established.

## Additional data-model dependency discovered during parity work

The recovered Gradebook roster and identity projection rely on a generic institutional resource registry:

- Recovered `apps/api/src/database/mongo-database.service.ts` defines `TenantInstitutionalResourceRecord`, `findTenantInstitutionalResource` and `listTenantInstitutionalResources`, querying `tenant_resource_registry`.
- Recovered `apps/api/src/database/migrations/tenant-institutional-resources-20261129.ts` creates that collection with strict schema validation and tenant-scoped indexes.
- The current development repository now has `services/api/src/database/migrations/0020-institutional-resource-registry.ts` and the tenant-scoped `InstitutionalResourceService`; the registry validates parent-child references and supports resource registration and leaf archival. Migration 0021 adds explicit enrollment-to-student identity links. Enrollment lifecycle provisioning/coordination remains a separate dependency.
- The recovered resource service's TypeScript union includes `student`, while the recovered migration's `resourceType` enum omits `student`. The identity projection expects student resources. This is a recovered-schema inconsistency and must be resolved explicitly rather than copied into the new architecture.

**Porting status:** the registry foundation is merged; Phases 127–129 add trusted roster/identity and transactional score-entry behavior; Phases 144–151 add the assessment lifecycle, grading-scheme registry and mapped weighted results. Enrollment lifecycle provisioning/coordination, immutable result snapshots, official release/history and production failover/load acceptance remain open.

The active-offering selector is now implemented in the development API and frontend. It returns only active offerings in the trusted tenant context, with a bounded minimal display projection; it is discovery UX only and does not replace server-side offering authorization on every Gradebook operation.


## Recovered Phase 43–89 source parity verification — 2026-12-12

The public recovered repository tree was re-inspected recursively. Its Gradebook delivery history contains Phase 43–88 (assessment/roster/moderation, weighted results, grading schemes, immutable snapshots, student history, institutional release, self-service and replica-set acceptance), plus Phase 89 MongoDB driver security remediation. The recovered Phase 48, 50, 53, 54 and 63 specifications and the recovered Gradebook API/UI source were inspected directly.

At current `developulms/ulms` main SHA `e6f1a7b4d85131b2ec5e7e9d5dbdff02cf352efe` (2026-12-12), the Gradebook controller exposes weighted results and versioned grading-scheme routes; the API maps results using the explicitly active offering scheme. The current controller still has no immutable result-snapshot creation/history, controlled release/supersession/revocation or student released-result history route. `StudentReleasedResultsWorkspace` is wired to request `/academic/gradebook/me/released-result-history`, but the route is not yet implemented; the UI therefore cannot yet be counted as an operational student-results service.

The recovered grading-scheme model is course-offering-bound. A tenant-global scheme-code/version proposal is not equivalent and must not be merged as a substitute. See [Phase 147 recovered source parity findings](../recovery/recovered-gradebook-source-parity-phase-147.md) for the full phase table, source paths, architecture constraints and safe-port order.

**Status:** recovered requirements/source verified; assessment lifecycle and active grading-scheme weighted-result mapping are now connected in the development repository. Immutable snapshots, controlled official release and student history remain incomplete. The 91-module catalogue and module completion counts are unchanged.
