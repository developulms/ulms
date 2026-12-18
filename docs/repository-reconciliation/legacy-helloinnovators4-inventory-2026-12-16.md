# Legacy repository reconciliation inventory

**Snapshot date:** 2026-12-16
**Legacy source:** `helloinnovators4/ulms` default-branch tree
**Active destination:** `developulms/ulms` default-branch tree

## Snapshot facts

**Fresh recursive-tree snapshot:** 2026-12-16, after merge commit `15538e74320cd0c252dfdb301db42e35af463bb9`.

- Legacy tree: **380 blob paths** (tree SHA `e2d9cf477b0500c825548324273a086f9c71e1cc`; not truncated).
- Active tree: **683 blob paths** (tree SHA `15538e74320cd0c252dfdb301db42e35af463bb9`; not truncated).
- Paths shared by both trees: **29**.
- Paths present only in legacy tree: **351**.
- Legacy-only frontend files under `apps/web/`: **14**.
- Legacy-only API/backend files under `apps/api/`: **151**.
- Legacy-only documentation files under `DOCS/`: **182**.
- Other legacy-only files: **4**.

The earlier snapshot figures (398/733/361, 15 frontend, zero backend) are superseded by this fresh tree comparison. In particular, the prior “zero legacy-only backend” classification was incorrect: the recovered repository uses the `apps/api/` path prefix, not `services/`. These are blob-path differences, not proof that functionality is absent from the active repository or that a file is obsolete. The active repository uses a newer monorepo layout (`services/api/`, `apps/web/`, `docs/`); compare semantics, tests, history and security boundaries before porting or closing any item. Preserve the active architecture and current 91-module scope.

### Content-level spot checks completed

- **Gradebook API:** the recovered `apps/api/src/academic/gradebook.service.ts` uses the earlier `MongoDatabaseService`, `TenantRequestContext` and direct audit-service architecture. The active `services/api/src/academic/gradebook.service.ts` uses `MongoService`, `TenantContextService`, tenant collection factories and the transactional outbox, and contains the current result-release integrity model. Do not copy the legacy service wholesale. Continue comparing individual legacy tests for unique acceptance cases.
- **Legacy application composition:** the recovered `apps/api/src/app.module.ts` wires a broad set of security, platform-admin, audit and gradebook providers. The active `services/api/src/app.module.ts` has a different modular composition. The old module file is architectural evidence, not a drop-in replacement; each capability must be mapped to an active module and verified against current authorization and tenant-context contracts.
- **Legacy hosting workspace:** `apps/web/src/HostingDeploymentWorkspace.tsx` is a browser-local readiness planner; it explicitly records that credentials are disconnected and no deployment is executed. The active deployment workflows and `docs/deployment/README.md` provide provider-specific automation boundaries, but MAC-backed provider registry, secret references, environment sync and release orchestration remain unimplemented.
- **Legacy OIDC provider:** the recovered `OidcSessionProvider.tsx` performs browser-side token parsing/signature checks and stores flow state in session storage. Treat it as historical protocol/test evidence only; do not transplant it without review against the active canonical authentication client and server-side token-validation boundary.

## Required reconciliation protocol

1. Compare each legacy-only file with active equivalents by purpose and content, not filename alone.
2. Classify as: port required; already superseded (record replacement); historical evidence (archive under `docs/`); duplicate; obsolete with rationale; or unresolved.
3. For implementation candidates, inspect commit history and tests, then port in a dedicated PR with regression tests. Do not blindly copy old code over newer tenant/security boundaries.
4. For historical DOCS artifacts, preserve source path, original phase/identifier and disposition in the `docs/` archive or this register. Do not silently discard phase records.
5. Reconcile the 91-module catalogue and roadmap from executable code, API contracts, authorization, tests and acceptance evidence—not from document counts.
6. Keep this inventory updated until every entry has an explicit disposition and all required ports are merged.

## Legacy-only paths requiring disposition

- [ ] `.github/workflows/dependency-audit.yml` — disposition pending content-level comparison.
- [ ] `DOCS` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-073.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-074.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-075.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-076.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-077.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-078.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-079.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-080.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-081.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-082.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-083.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-084.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-085.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-086.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-087.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-088.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-089.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-090.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-091.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-092.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-093.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-094.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-095.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-096.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-097.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-098.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-099.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-100.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-101.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-102.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-103.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-104.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-105.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-106.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-107.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-108.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-109.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-110.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-111.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-112.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-113.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-114.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-115.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-116.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-117.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-118.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-119.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-120.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-121.md` — disposition pending content-level comparison.
- [ ] `DOCS/DOC-122.md` — disposition pending content-level comparison.
- [ ] `DOCS/Deployment-Phase-108-NestJS-Production-Entrypoint.md` — disposition pending content-level comparison.
- [ ] `DOCS/Deployment-Phase-109-MAC-Production-Start-Manifest.md` — disposition pending content-level comparison.
- [ ] `DOCS/README.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Architecture-Baseline.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Audit-Closure-and-Delivery-Plan.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Domain-Architecture-and-Threat-Model.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Execution-Closure-Register.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Frontend-Phase-100-Shared-UI-Primitives.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Frontend-Phase-101-Accessible-Tabs-and-Dashboard-Layouts.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Frontend-Phase-102-Gradebook-Workspace-Migration.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Frontend-Phase-103-Gradebook-Data-Tables.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Frontend-Phase-104-Shareable-Workspace-Routes.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Frontend-Phase-106-Session-Scope-Invalidation.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Frontend-Phase-107-Provider-Neutral-Deployment-Readiness.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Frontend-Phase-99-Complete-Workspace-Shell.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-01-Tenant-Safe-MongoDB-Foundation.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-02-OIDC-Authentication-and-Tenant-Membership.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-03-Deny-by-Default-Authorization.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-04-Trusted-Request-Scoped-Tenant-Context.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-05-Tenant-Membership-Schema-and-Migrations.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-06-Tenant-Audit-Evidence-Foundation.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-07-Tenant-Security-Event-Instrumentation.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-08-Platform-Authentication-Audit-Context.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-09-Failed-Tenant-Membership-Audit.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-09-Tenant-Membership-Selection-Failure-Audit.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-10-Separate-MongoDB-Migration-Identity.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-11-Request-Scoped-Tenant-Isolation-Verification.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-12-Effective-MongoDB-Audit-Privileges.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-13-MAC-MAD-Privileged-Action-Audit.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-14-Platform-Admin-Authorization-and-Approval.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-15-Platform-Approval-Issuance-and-Decision.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-16-Platform-Administrator-Grant-Lifecycle.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-17-MAC-Demo-Data-Governance.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-18-Platform-Approval-Audit-Coupling.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-19-Platform-Admin-Bootstrap-Readiness.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-20-Platform-Admin-Grant-Inventory.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-21-MAC-Demo-Data-Management-API.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-22-MAC-Standard-Demo-Fixtures.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-23-MAC-Demo-Data-Governance-Console.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-24-OIDC-Web-Session-Provider.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-25-MAC-Navigation-and-Tenant-Fixture-Consumer.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-26-Tenant-Scoped-Authorization-Policy-Provider.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-27-Trusted-Tenant-Authorization-Target-Loader.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-28-Authorization-Evaluation-Outcome-Audit.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-29-Trusted-Tenant-Membership-Target-Loader.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-30-Platform-Admin-Authorization-Outcome-Audit.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-31-MAD-Read-Only-Operations-Overview.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-32-MAD-Read-Only-Overview-UI.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-33-Verified-Tenant-Collection-Boundary.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-34-Trusted-Institutional-Resource-Target-Loading.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-35-Authorization-Policy-Rule-Integrity.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-36-Controlled-Tenant-Policy-Provisioning.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-37-MAC-Authorization-Policy-Management-API.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-38-MAC-Authorization-Policy-Management-Console.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-39-Accurate-Privileged-Inventory-Read-Audit-Outcomes.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-40-Bounded-MAC-Platform-Audit-Read.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-41-Audit-Read-Request-Correlation.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Implementation-Phase-42-Bounded-MAC-Audit-Export.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-MAC-MAD-Core-Platform-Definition.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Master-Documentation-Audit.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Master-Documentation-Programme.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Module-Delivery-Register.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-MongoDB-Schema-Migration-Operations-Policy.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-OIDC-Token-Compatibility-Contract.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Offline-Synchronization-and-Device-Security-Contract.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-PWA-Offline-Cache-Boundary.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-43-Academic-Gradebook-Foundation.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-44-Academic-Gradebook-Workspace-UI.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-45-Trusted-Academic-Course-Roster-Read.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-46-Grade-Submission-Moderation-Publication.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-47-Grade-Results-Moderation-UI.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-48-Weighted-Course-Results.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-49-Weighted-Course-Results-Workspace-UI.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-50-Versioned-Institutional-Grading-Scheme-Registry.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-51-Institutional-Grading-Scheme-Workspace-UI.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-52-Grading-Scheme-Activation-Retirement-Lifecycle.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-53-Active-Grading-Scheme-Result-Mapping.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-54-Immutable-Academic-Course-Result-Snapshots.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-55-Immutable-Result-Snapshot-Workspace-UI.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-56-Trusted-Student-Identity-Projection.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-57-Student-Identity-Aware-Academic-Workspace-UI.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-58-Immutable-Student-Provenance-in-Result-Snapshots.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-59-Student-Academic-Result-History-API.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-60-Student-Academic-History-Workspace-UI.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-61-Student-Academic-History-Cursor-Pagination.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-62-Course-Result-Snapshot-History-Pagination.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-63-Institutional-Course-Result-Release-Governance.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-64-Course-Result-Release-History-Cursor-Pagination.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-65-Institutional-Result-Release-Ledger-Chain-Integrity.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-66-Gradebook-Institutional-Result-Release-Workspace.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-67-Institutional-Release-UI-Retry-and-Scope-Integrity.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-68-Student-Released-Result-History-Read-Model.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-69-Tenant-Scoped-Student-Identity-Binding.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-70-Student-Released-Results-Workspace.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-71-Student-Self-Service-Authorization-Hardening.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-72-Student-Identity-Lifecycle-and-Academic-Support.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-73-Institutional-Student-Identity-Proofing-Policy.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-74-Grade-Assessment-Submission-and-Score-Serialization.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-75-Transactional-Gradebook-Audit-Coupling.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-76-Gradebook-Audit-Failure-Rollback-Tests.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-77-Real-MongoDB-Replica-Set-Audit-Rollback-Acceptance.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-78-Gradebook-Replica-Set-Concurrency-Acceptance.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-79-Three-Node-Replica-Set-Election-Recovery.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-80-Deterministic-Replica-Set-Election-Test.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-81-Transient-Transaction-Retry-Acceptance.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-82-In-Flight-Transaction-Primary-Stepdown-Recovery.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-83-Unknown-Transaction-Commit-Result-Retry.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-84-Commit-Retry-After-Connection-Loss.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-85-Post-Commit-Acknowledgement-Loss.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-86-Session-Bound-Enrollment-Eligibility-Reads.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-87-Enrollment-Lifecycle-Coordination-Contract.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-88-Gradebook-Assessment-Lifecycle-Audit-Atomicity.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-89-MongoDB-Driver-SRV-Validation-Security-Remediation.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-90-Tenant-Scoped-Cursor-Encapsulation.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-91-Runtime-Private-Tenant-Request-Context.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-92-Runtime-Private-MongoDB-Handles.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-93-MongoDB-Client-Construction-Boundary-Guard.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-94-Locked-Schema-Migration-Entrypoint-Guard.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-95-MongoDB-Driver-Import-Boundary-Guard.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-96-AST-Based-MongoDB-Driver-Loading-Boundary-Guard.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-97-Bounded-Tenant-Scoped-Cursor-Materialization.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Phase-98-Raw-MongoDB-Collection-Access-Boundary.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Recovered-Repository-Comparison-and-Consolidation-Audit.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Recovered-Repository-Reconciliation-2026-12-11.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Repository-Audit-and-Implementation-Blockers.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Requirement-to-Evidence-Traceability-Register.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Requirements-Traceability-Baseline.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Source-Extraction-Coverage.csv` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Source-ID-Reconciliation.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Source-Requirement-Traceability.csv` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Visual-Architecture-and-Implementation-Map.md` — disposition pending content-level comparison.
- [ ] `DOCS/ULMS-Visual-Design-Baseline-and-Academic-Module-Specifications.md` — disposition pending content-level comparison.
- [ ] `apps/api` — disposition pending content-level comparison.
- [ ] `apps/api/jest.config.cjs` — disposition pending content-level comparison.
- [ ] `apps/api/nest-cli.json` — disposition pending content-level comparison.
- [ ] `apps/api/package.json` — disposition pending content-level comparison.
- [ ] `apps/api/src` — disposition pending content-level comparison.
- [ ] `apps/api/src/RUNTIME-CONFIG.md` — disposition pending content-level comparison.
- [ ] `apps/api/src/academic` — disposition pending content-level comparison.
- [ ] `apps/api/src/academic/course-result-release.types.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/academic/gradebook.controller.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/academic/gradebook.course-result-release.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/academic/gradebook.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/academic/gradebook.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/academic/gradebook.types.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/app.module.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/app.module.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrate.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-course-result-release-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-course-result-release-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-course-result-snapshots-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-course-result-snapshots-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-grade-schemes-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-grade-schemes-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-grade-workflow-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-grade-workflow-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-gradebook-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-gradebook-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-grading-scheme-lifecycle-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-grading-scheme-lifecycle-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-roster-lookup-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-roster-lookup-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-snapshot-student-provenance-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-snapshot-student-provenance-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-student-result-history-index-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/academic-student-result-history-index-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-approval-audit-coupling-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-approval-audit-coupling-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-approval-lifecycle-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-approval-lifecycle-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-audit-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-audit-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-authorization-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-authorization-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-authorization-outcomes-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-authorization-outcomes-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-grant-inventory-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-grant-inventory-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-grant-lifecycle-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-admin-grant-lifecycle-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-audit-events-20261128.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-audit-events-20261128.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-audit-membership-failure-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-audit-membership-failure-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-demo-data-governance-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/platform-demo-data-governance-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/student-identity-link-revocation-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/student-identity-link-revocation-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/student-identity-links-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/student-identity-links-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/student-identity-projection-20261130.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/student-identity-projection-20261130.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/tenant-audit-events-20261128.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/tenant-audit-events-20261128.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/tenant-authorization-policies-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/tenant-authorization-policies-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/tenant-institutional-resources-20261129.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/tenant-institutional-resources-20261129.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/migrations/tenant-memberships-20261128.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-audit-privilege-policy.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-audit-privilege-policy.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-client-construction-boundary.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-database-config.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-database-config.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-database.course-result-release.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-database.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-database.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-demo-data-persistence.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-tenant-policy-persistence.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongo-transaction.integration.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongodb-driver-import-boundary.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/mongodb-raw-collection-access-boundary.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/schema-migration-entrypoint-boundary.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/schema-migration-lock.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/schema-migration-lock.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/schema-migration-runner.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/schema-migration-runner.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/tenant-scoped-collection.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/tenant-scoped-collection.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/database/verify-mongodb-audit-privileges.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/main.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/runtime-config.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/runtime-config.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/README.md` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/audit-event-integrity.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/audit-event-integrity.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/audit-event.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/audit-event.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/audit-event.types.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/authorization-policy-provider.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/authorization.guard.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/authorization.guard.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/authorization.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/authorization.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/authorization.types.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/mac-authorization-policy.controller.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/mac-authorization-policy.controller.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/mac-demo-data.controller.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/mac-demo-data.controller.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/master-admin-dashboard.controller.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/master-admin-dashboard.controller.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/master-admin-dashboard.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/master-admin-dashboard.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/oidc-authentication.guard.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/oidc-authentication.guard.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/oidc-jwt-verification.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/oidc-jwt-verification.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-approval.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-approval.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-authorization.guard.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-authorization.guard.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-authorization.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-authorization.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-authorization.types.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-grant-inventory.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-grant-inventory.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-grant.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-admin-grant.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-audit-event-integrity.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-audit-event.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-audit-event.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-audit-event.types.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-audit-read.controller.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-audit-read.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-audit-read.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-authorization-policy.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-authorization-policy.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-demo-data-fixtures.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-demo-data.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-demo-data.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/platform-demo-data.types.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-authorization-target-loader.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-authorization-target-loader.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-context.guard.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-context.guard.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-demo-fixture.controller.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-demo-fixture.controller.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-demo-fixture.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-demo-fixture.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-membership.service.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-membership.service.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-request-context.e2e.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-request-context.spec.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/security/tenant-request-context.ts` — disposition pending content-level comparison.
- [ ] `apps/api/src/testing` — disposition pending content-level comparison.
- [ ] `apps/api/src/testing/demo-data-fixtures.ts` — disposition pending content-level comparison.
- [ ] `apps/api/tsconfig.json` — disposition pending content-level comparison.
- [ ] `apps/web/src/App.spec.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/GradebookWorkspace.test.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/HostingDeploymentWorkspace.test.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/HostingDeploymentWorkspace.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/MacAuthorizationPolicyConsole.test.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/MacDemoDataConsole.test.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/MadOperationsOverview.test.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/PlannedWorkspace.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/StudentReleasedResultsWorkspace.test.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/TenantDemoFixtureConsumer.test.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/WorkspaceNavigation.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/auth` — disposition pending content-level comparison.
- [ ] `apps/web/src/auth/OidcSessionProvider.test.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/auth/OidcSessionProvider.tsx` — disposition pending content-level comparison.
- [ ] `apps/web/src/ui/Primitives.spec.tsx` — disposition pending content-level comparison.
- [ ] `eslint.config.mjs` — disposition pending content-level comparison.
- [ ] `scripts` — disposition pending content-level comparison.
- [ ] `scripts/check-doc-register.mjs` — disposition pending content-level comparison.
- [ ] `tsconfig.base.json` — disposition pending content-level comparison.

## Scope exclusions

- This inventory does not assert that the legacy-only paths are missing functionality in the active repository; equivalent or newer implementations may exist.
- This inventory does not claim either repository is fully reconciled.
- No legacy file has been copied or deleted by generating this register.

## Legacy-only frontend path reconciliation — 2026-12-16

The 14 legacy-only frontend paths were compared by path and responsibility against the active frontend tree. The active repository has newer implementations for the principal operational workspaces and test suites. This is a **path-level disposition pass**, not a claim that every legacy test assertion has been semantically ported. Do not delete the legacy source or mark a module complete on this evidence alone.

| Legacy-only path | Active counterpart / evidence | Disposition |
|---|---|---|
| `apps/web/src/App.spec.tsx` | Current application shell plus `workspace-coverage.test.mjs`, route and workspace navigation tests | Superseded candidate; compare assertions before archival |
| `apps/web/src/GradebookWorkspace.test.tsx` | `GradebookWorkspace.tsx`; gradebook lifecycle, contract, score, submission, moderation and release tests | Superseded candidate; retain any unique regression cases |
| `apps/web/src/HostingDeploymentWorkspace.tsx` | `docs/deployment/README.md`; manual Vercel and SFTP/FTPS deployment workflows | Historical UI design input; not equivalent to a live MAC deployment control plane; review whether a dedicated provider-readiness UI is still required |
| `apps/web/src/HostingDeploymentWorkspace.test.tsx` | Deployment workflows and deployment documentation; no same-named active UI test | Review with the hosting UI decision; do not claim its local checklist is provider integration |
| `apps/web/src/MacAuthorizationPolicyConsole.test.tsx` | `MacAuthorizationPolicyConsole.tsx` and `mac-authorization-policy-console.test.mjs` | Superseded candidate; compare unique approval and denial assertions |
| `apps/web/src/MacDemoDataConsole.test.tsx` | Active MAC demo-data console and `mac-demo-data-console.test.mjs` / contract tests | Superseded candidate; compare lifecycle and authorization assertions |
| `apps/web/src/MadOperationsOverview.test.tsx` | `MadOperationsOverview.tsx`, `mad-operations-overview.test.mjs`, API service tests | Superseded candidate; compare authorization, stale-response and aggregate-integrity assertions |
| `apps/web/src/PlannedWorkspace.tsx` | `DomainWorkspace.tsx` and canonical module/workspace route registry | Superseded presentation component; preserve the explicit non-operational boundary |
| `apps/web/src/StudentReleasedResultsWorkspace.test.tsx` | `StudentReleasedResultsWorkspace.tsx` and `student-released-results-lifecycle.test.mjs` | Superseded candidate; compare student-identity and released-only response assertions |
| `apps/web/src/TenantDemoFixtureConsumer.test.tsx` | `TenantDemoFixtureConsumer.tsx`, tenant fixture contract/context and HTTP integration tests | Superseded candidate; compare tenant isolation and denial assertions |
| `apps/web/src/WorkspaceNavigation.tsx` | `workspace-navigation.mjs`, declarations and tests | Superseded navigation model; preserve canonical 91-module catalogue and 16 workstream mappings |
| `apps/web/src/auth/OidcSessionProvider.tsx` | `auth-client.ts` and active application authentication/session integration | Historical OIDC implementation; do not transplant without protocol/security review |
| `apps/web/src/auth/OidcSessionProvider.test.tsx` | Current authentication contract and session tests | Review unique PKCE, nonce, issuer/audience and token-verification coverage before archival |
| `apps/web/src/ui/Primitives.spec.tsx` | `ui/Primitives.tsx` and `ui-primitives-render.test.mjs` | Superseded candidate; compare accessibility and rendering assertions |

### Remaining reconciliation actions

- [ ] Semantically diff each legacy-only test against its active counterpart; port any unique security, authorization, tenant-isolation, accessibility or lifecycle regression before archival.
- [ ] Decide whether the legacy hosting-readiness UI should be redesigned as a real MAC provider preflight interface. Its former local checklist is not an operational deployment integration.
- [ ] Preserve the legacy OIDC provider and tests as historical evidence until the active authentication implementation's complete protocol and browser acceptance coverage is demonstrated.
- [ ] Update this register with commit/PR evidence for every port or archival decision.

**Frontend reconciliation status:** all 14 legacy-only frontend paths now have an identified active counterpart or an explicit review decision. Semantic test-assertion reconciliation remains open; no legacy frontend path is silently discarded.


## Fresh recursive-tree refresh — 18 December 2026

A new complete recursive-tree comparison was performed after active-main commit `0399be006761e3248097ddb40e96121720eb2d02`. The recovered original remained on its current `main` tree. Counts below distinguish all tree entries from file blobs.

| Measure | Active `developulms/ulms` | Recovered `helloinnovators4/ulms` |
|---|---:|---:|
| Recursive tree entries (files + directories) | 825 | 398 |
| Tracked file blobs | 772 | 380 |
| Files under `apps/web/` | 244 | 34 |
| API files under `services/api/` (active) / `apps/api/` (recovered) | 326 | 151 |
| Documentation files under `docs/` (active) / `DOCS/` (recovered) | 174 | 182 |

- Exact shared blob paths: **29**.
- Active-only blob paths: **743**.
- Recovered-only blob paths: **351**.
- The 351 recovered-only paths comprise **14 frontend files**, **151 legacy API files**, **182 documentation files**, and **4 other files**.
- These are path-level counts, not semantic parity or functionality scores. The active repository's newer `services/api/` layout is not an exact-path match for the recovered `apps/api/` layout; the documentation roots also differ by case and structure.
- The recovered-only files remain reconciliation candidates until each receives an explicit disposition: port required, already superseded with replacement evidence, historical source to preserve under `docs/`, duplicate, obsolete with rationale, or unresolved. Do not wholesale-copy the legacy API or documents over the active architecture.
- The current atomic catalogue remains **91 modules: 11 in progress, 80 planned, 0 fully implemented, 0 verified**. These planning statuses must not be inferred from tree counts or the legacy 32-module register.

The previous 16 December snapshot above is retained as historical evidence. This refresh supersedes its inventory counts only; it does not close any legacy-only path disposition or assert that repository reconciliation is complete.
