# ULMS implementation roadmap

**Baseline:** Repository bootstrap, initial application/API scaffolds, browser OIDC Authorization Code + PKCE, verified tenant-session discovery/selection, responsive domain workspace foundations, and PWA cached-shell/install/network readiness are committed. Product-domain implementation remains ahead. This roadmap is an evidence-based status snapshot as of 2026-12-11.

**Current primary mainline accounting (2026-12-22):** 91 total; 91 In progress, 0 Planned, 0 fully implemented and 0 verified after PR #993 merged ANA-004's tenant-safe query/index policy foundation, PR #997 merged ANA-003's secure-export request/approval/reauthorization policy foundation, PR #1007 merged OPS-002's privacy-safe metric sample validation policy, PR #1010 merged FIN-002's linked compensating-reversal policy foundation, and PR #1012 merged PPL-001's tenant-scoped student-profile API/workspace vertical slice. Both modules remain partial and unaccepted; their full service, API/UI, persistence and operational acceptance remain outstanding. PR #967 LRN-001, PR #968 MAC-003, PR #970 LIB-005, PR #976 MAD-001, PR #982 DEV-002 and PR #989 MAD-001 are partial, not accepted; PR #986 adds DEV-002 registered-scope and strict-input hardening without changing module counts; PR #1010 adds linked FIN-002 reversal validation without changing module counts; PR #1012 adds PPL-001 profile API/workspace foundations, but does not complete privacy, consent, full lifecycle or browser acceptance. There are no Planned modules on mainline at this checkpoint; ANA-003 and ANA-004 remain partial In progress modules. This is synchronized with the canonical UI catalogue and row-level module register. Older phase entries below preserve their original point-in-time counts and should be read as historical snapshots, not current totals.

## Status definitions
- Planned — specified, not started.
- In progress — active implementation exists in repository.
- Implemented, unverified — code exists but verification is incomplete.
- Verified — acceptance criteria, required tests and documentation pass.
- Blocked — dependency/external issue prevents progress.
- Deferred — postponed with rationale.

## Workstream register

Current status is derived from the canonical 91-row catalogue; counts below are the authoritative planning labels for this snapshot. Every workstream has active implementation activity, but none is thereby accepted as complete.

| Workstream | Total | In progress | Planned |
|---|---:|---:|---:|
| Platform and tenant foundations | 6 | 6 | 0 |
| Identity and access management | 8 | 8 | 0 |
| Academic administration | 8 | 8 | 0 |
| Learning operations | 8 | 8 | 0 |
| Grades and academic records | 5 | 5 | 0 |
| Student, staff and faculty | 5 | 5 | 0 |
| Finance and payments | 7 | 7 | 0 |
| Library services | 5 | 5 | 0 |
| Communication and notices | 5 | 5 | 0 |
| Master Admin Console | 5 | 5 | 0 |
| Master Admin Dashboard | 5 | 5 | 0 |
| Integration and orchestration | 5 | 5 | 0 |
| Developer ecosystem | 4 | 4 | 0 |
| Offline and device capabilities | 5 | 5 | 0 |
| Operations and reliability | 6 | 6 | 0 |
| Reporting, search and data insights | 4 | 4 | 0 |

## Cross-cutting foundation status

| Foundation | Status | Evidence/limitation |
|---|---|---|
| Repository structure and governance docs | In progress | Repository layout, contribution/security policies and documentation committed |
| React application shell | In progress | `apps/web`; approved responsive multi-card/multi-tab shell, 91-module catalogue navigation, Student/Faculty/Academic Administration/University Management/Platform Operations role workspaces, OIDC PKCE sign-in, in-memory Bearer API requests, authenticated session lookup, verified tenant selection and explicit auth/error/empty states. API-backed journeys include academic calendar lifecycle, versioned calendar policies, term dependency register, organization hierarchy, Gradebook assessment setup/opening and student released-results history; most other domain APIs remain pending |
| Responsive approved-style interface foundation | In progress | Approved modular multi-card/multi-tab interface across desktop/tablet/mobile; domain workspaces and five dedicated role workspaces map all 91 catalogue records across 16 workstreams. MAC demo-data, authorization-policy, platform-audit, environment and MAD operations interfaces are present; complete privileged control-plane and live telemetry API acceptance remains outstanding |
| PWA configuration | In progress | PR #92 merged as `d1f6d5595cc76583ee7332f426151ee3243f917e`: static app-shell precaching, cache cleanup, API navigation-fallback exclusion, browser network-state/offline-shell notice and supported install prompt. Authenticated API caching, IndexedDB persistence, durable offline sync, conflict resolution and device management remain unimplemented |
| NestJS/Fastify API shell | In progress | `services/api` |
| OpenAPI and domain APIs | In progress | OpenAPI setup, health/authentication endpoints and academic calendar/policy/dependency, academic organization and Gradebook controllers; the majority of the 91 module domains still lack API controllers |
| MongoDB-native persistence foundation | In progress | Managed connection, tenant-scoped repository, versioned migrations and replica-set transaction boundary committed; CI now executes a live MongoDB 7.0 replica-set commit/rollback integration test (54 API tests passed on PR #35); production topology, failover and operational verification remain pending |
| Tenant context and authentication | In progress | Deep immutable tenant-context snapshots, immutable request-principal snapshots, verified tenant-job envelopes and HTTP interceptor lifecycle tests merged. OIDC RS256 signature/issuer/audience/JWKS verification and tenant-membership lookup are implemented; PR #68 hardens safe-integer iat/exp validation, caps access-token lifetime at one hour and rejects JWKS redirects; PR #69 adds required jti revocation lookup, an audited revocation store and migration 0008; PR #70 adds authenticated current-access-token logout with tenant-optional routing while retaining bearer authentication; PR #72 verifies durable, subject-bound and idempotent revocation with transactional audit evidence against a live MongoDB replica set. PR #74 enforces RSA signing-key strength and authorized-party binding; PR #75 verifies concurrent idempotent revocation. PR #77 tightens MFA assurance to require an explicit provider `mfa` marker by default, rejecting inference from single methods such as OTP, hardware key or WebAuthn. Production issuer and account provisioning/status, token introspection, refresh-token rotation, account-wide session invalidation, native MFA enrollment/recovery and SAML federation remain unconfigured. PR #89 adds the browser OIDC Authorization Code + PKCE S256 client, in-memory access tokens, Bearer API calls, `GET /auth/session` and verified tenant membership selection; logout calls the existing revocation endpoint. Production IdP/client/CORS/audience/JWKS and membership provisioning, refresh rotation, provider single logout, step-up MFA UX, account recovery and SAML remain unconfigured |
| RBAC and ABAC | In progress | Tenant-membership-aware route RBAC and trusted-principal ABAC decision-boundary validation merged; domain-wide policy coverage and production privileged policies remain pending |
| Transactional outbox | In progress | Transaction-bound writer, immutable bounded payload snapshots, hardened tenant repository boundary and validator migration merged. PR #53 adds the only exported dispatch entry point: verified system-worker credentials plus explicit `outbox.dispatch` and `audit.write` permissions, with start/success/failure audit lifecycle. Default verifier remains fail-closed; production issuer configuration, worker registry provisioning/revocation administration, standalone one-shot worker process and HMAC-authenticated HTTPS webhook transport are merged in PR #60; external scheduler/secret-manager deployment, receiver implementation, replay tooling and operational metrics remain pending; the receiver-side HMAC/idempotency requirements are specified in docs/integrations/outbox-webhook-contract.md. PR #56 adds the signed RS256 verifier and migration 0007, PR #57 adds the least-privilege MongoDB role definition, PR #58 wires worker operations to a separate worker-only MongoClient, and PR #61 verifies the allow/deny permission matrix against authenticated MongoDB; PR #65 verifies academic domain/outbox transaction rollback; PR #66 verifies committed academic outbox events remain tenant scoped |
| Academic organization hierarchy | In progress | Tenant-scoped campus/faculty/school/department API, parent validation and migration 0004 committed; PR #64 verifies real HTTP tenant isolation, cross-tenant parent denial and tenantId spoofing against a live MongoDB replica set |
| Academic calendar and terms | In progress | Tenant-scoped create/list/read/publish API, validation and migration 0003; PR #64 verifies live HTTP tenant isolation and publication boundaries; PR #65 verifies create/publish rollback on outbox failure; PR #79 adds frontend list/create/publish integration; PR #82 adds term-aware creation with bounded term dates; PR #84 adds permission-guarded transactional draft-term replacement; PR #115 adds draft metadata editing; PR #124 adds guarded archive/reopen; PR #127 adds scheduled-term activation and active-term completion with optimistic concurrency and transactional outbox events; PR #130 adds immutable tenant-scoped lifecycle snapshots, migration 0009, bounded history API, responsive history viewer and replica-set pagination/isolation/rollback tests. Verified on exact head `97b8e0e9517d76b1016990f3315250a3c697080f`; merged as `4940ab2b559e43d75727b7f3d2a91e8a6d9cca53`. PR #135 adds migration 0010 for effective-dated institutional policy records; PR #136 adds tenant-scoped draft create/list/read APIs; PR #137 adds migration 0011, tenant/code publication serialization, effective-date overlap rejection and a transactional outbox event (merged as `78d5c358f7d453753736b5689d474e976e140b92`, all five exact-head checks passed); PR #138 adds optimistic-concurrency draft editing (merged as `2db291d6e9021ddc543cf1b0e3907ad6c7e1a1ba`, all five exact-head checks passed). PR #139 adds migration 0012, immutable calendar policy-version pinning and policy-rule enforcement (merged as `4a6ff15084489fdb88f0566b9c2908277ce7c478`; exact-head CI, CodeQL, Dependency Review and governance passed; post-merge CI, governance and CodeQL passed). PR #140 adds migration 0013 and transactional append-only policy audit evidence for draft creation, draft editing and publication (merged as `45ba9e2b19143a52b649e1a4819ed6847b2e1cec`; exact-head and post-merge CI, CodeQL, TypeScript/JavaScript analysis, Dependency Review and governance passed). PR #141 adds the dedicated permission-guarded, tenant-scoped, cursor-paginated read-only policy audit history API (merged as `ae14417290b969fb3894f3e4a0a8252bc5f4c9c9`; exact-head and post-merge CI, CodeQL and governance passed). PR #142 proposes migration 0014 and guarded policy retirement; it remains pending exact-head verification and merge. Full registration/examination-window and holiday enforcement, live replica-set audit/concurrent-publisher rollback tests, term cancellation/rollback, restore-from-history, timetable/enrolment integration and full academic acceptance remain pending |
| Workspace CI | In progress | PRs #3, #4, #1, #2, #5, and #51 through #80 are merged after their required exact-head checks passed (with each pull request's specific workflow set recorded in its delivery entry). PR #51 establishes the committed pnpm lockfile and frozen-install CI; its five checks (CI, Dependency Review, CodeQL, TypeScript/JavaScript analysis and repository governance) all passed on head `a5d1189056f95dcbbb04e85bc9efd00ab46fad69`. The lockfile resolves patched `@fastify/middie@9.3.10`, `glob@11.1.0`, `js-yaml@4.3.2`, `lodash@4.18.1` and `path-to-regexp@8.4.2`. CI uses read-only repository permissions and does not self-mutate or push lockfile changes. PRs #55 and #56 each passed all five required checks on their exact heads; PRs #57 and #58 each passed Dependency Review, repository governance, ULMS CI and CodeQL on their exact heads before merge; PR #59 reconciled the merged implementation documentation; PR #60 added the standalone one-shot runtime and signed webhook transport; PR #61 added authenticated MongoDB authorization integration tests (184 API tests passed); PR #64 added live academic API tenant-isolation coverage (185 tests passed); PR #65 added transactional outbox rollback coverage (186 tests passed); PR #66 added tenant-scoped committed-event assertions (186 tests passed); PR #68 hardened OIDC token timestamp/lifetime validation (188 tests passed); PR #69 added audited token revocation storage and lookup (195 tests passed); PR #70 added authenticated current-token logout (196 tests passed); PR #72 added live MongoDB replica-set verification for durable subject-bound revocation, idempotency, expiry handling and transactional audit evidence (197 tests passed). All four required exact-head workflows passed on PR #72. GitHub confirms `main` remains unprotected. PR #89 passed typecheck, build, complete test suite, CodeQL, dependency review and governance on exact head `19a60f683146cdcfff0ad36c08dca1f13b71a76b`; merged as `124c25083d3c6158421579a907207e998c8867e5`. PR #90 reconciled frontend/auth/module accounting documentation; all five exact-head checks passed before merge as `0a44694dc445c5a39d2c4432e9732556c873f9ab`. PR #92 adds PWA install prompt, network-state/offline cached-shell messaging and Workbox static asset precaching while explicitly excluding API paths from navigation fallback; all five exact-head checks passed (CodeQL, TypeScript/JavaScript analysis, workspace install/typecheck/build/test, dependency review and governance), and it merged as `d1f6d5595cc76583ee7332f426151ee3243f917e` |
| Branch protection | Blocked | Live GitHub branch endpoint reports `main` as `protected: false` and `protection.enabled: false`; required reviews, required status checks and restrictions are not enforced. Enable branch protection/rulesets in repository settings and verify the effective rules |

## Historical pull-request and repository gate snapshot — 2026-12-10

- PR #78 — reconciled identity-security delivery and roadmap evidence through PR #77; all four required exact-head workflows passed before squash merge; merged commit `25f143c8707571edd7f955f79a9f8a88c8918f0a`.
- PR #79 — expanded the frontend into a responsive ULMS workspace with grouped navigation, actual academic calendar and organization API operations, distinct MAC/MAD foundations, developer/PWA status views and explicit non-production/authentication boundaries. Corrected the missing Vite client type declaration after initial CI feedback. All four required exact-head workflows passed; CI included frontend typecheck/build and 200 passing API tests; merged commit `2fb0c1c4c1e022f70ad8365269af91e18b5fe081`.
- PR #80 — added a searchable/filterable frontend explorer for all 91 catalog records across 16 product domains, with dependencies and acceptance criteria; preserved source catalog statuses and counts. All four required exact-head workflows passed before squash merge; merged commit `f344f8cb40bf1b0bef6e209fcd3ba71741ca8cc3`.
- PR #82 — completed the academic calendar term-entry form (up to 16 terms, date-bounded) and parent-aware organization hierarchy UI using existing tenant-scoped API contracts; recursively loads organization descendants and enforces the supported parent-type choices in the UI while retaining backend validation. All four required exact-head workflows passed before squash merge; merged commit `8f8fb837c97954326c1560974858f40174baff28`.
- PR #84 — merged as `a6e23a7fca7338518d7a3f1b8902a585ea0dbed2`; adds draft-only academic term replacement guarded by `academic.calendar.update`, canonical date/overlap validation, conditional MongoDB update and transactional outbox event, plus the frontend editor and developer API reference. All five exact-head checks passed; the API suite passed 201 tests with zero failures. This does not complete ACA-001.
- PR #89 — implemented OIDC Authorization Code + PKCE S256 in the browser, memory-only access-token handling, Bearer API requests, authenticated `GET /auth/session`, verified multi-tenant selection and logout integration. Fixed a missing comma in the domain-workspace catalog configuration discovered by CI and added session endpoint integration coverage. Typecheck, build, full test suite, CodeQL, dependency review and governance all passed on exact head `19a60f683146cdcfff0ad36c08dca1f13b71a76b`; merged as `124c25083d3c6158421579a907207e998c8867e5`.
- PR #88 — closed as superseded; its domain workspace changes and syntax correction were incorporated into PR #89.
- PR #90 — reconciled frontend implementation status, OIDC/tenant-session boundaries and module accounting (91 total, 7 in progress, 84 planned, 0 fully built and verified). Typecheck, build, tests, CodeQL, dependency review and governance passed on exact head `313e22452171d876e03b4dd8050380b5f5dd31e0`; merged as `0a44694dc445c5a39d2c4432e9732556c873f9ab`.
- PR #94 — added the tenant-scoped, permission-guarded academic organization name-update API with optimistic concurrency and transactional outbox publication; all required exact-head checks passed before merge.
- PR #95 — added frontend inline organization-name editing using the server-issued `updatedAt` concurrency token; all five exact-head checks passed before squash merge as `fc8e4441c28e9aa10d9e6471a08cd5f80a3d4a96`.
- PR #96 — added safe leaf-only soft archival with `academic.organization.archive`, active-child prevention, parent-version write-conflict serialization, optimistic concurrency and transactional outbox publication. The first CI run exposed two test expectation/mock defects; both were corrected. All five exact-head checks then passed, including CodeQL and workspace install/typecheck/build; merged as `f8b0ad84c04c9f4dcadd0a28f13d4501fcd48a0a`.
- PR #98 — exposes the backend archival operation in the organization hierarchy UI for active leaf units, with explicit confirmation, current-version token and backend-authoritative authorization; frontend/module documentation updated. All five exact-head checks, including CodeQL and workspace typecheck/build, passed; merged as `12d09dbe9b1cee371673025cb08cbc93447620ee`.
- PR #100 — adds permission-guarded academic organization restoration, canonical optimistic-concurrency validation, active-parent enforcement, parent-version serialization, transactional outbox event and unit/live replica-set integration coverage. All five exact-head checks, including CodeQL and workspace typecheck/build/tests, passed; merged as `bea479ee1d29d869a6970b57e50998a92464625d`.
- PR #101 — adds tenant-scoped active/archived hierarchy listing and a frontend archived-record view with parent-first restore controls. The UI refreshes both hierarchy states after restoration and leaves permission, parent-state and concurrency enforcement to the backend. All five exact-head checks, including CodeQL and workspace typecheck/build/tests, passed; merged as `acbac4530c1f66eaf26a4d5b930f34ac2830b810`.
- PR #102 — adds permission-guarded academic organization subtree reparenting with strict payload validation, active/valid parent enforcement, cycle and maximum-depth checks, descendant ancestry/depth recalculation (including archived descendants), old/new parent and subtree write-conflict serialization, optimistic concurrency and transactional outbox publication. All five exact-head checks, including CodeQL and workspace typecheck/build/tests, passed; merged as `bbe6a63b14b14e5bdeac31d99ac16273fe8371b9`.
- PR #103 — exposes safe subtree reparenting in the approved organization hierarchy UI for active faculties, schools and departments. Parent choices are constrained by unit type, current hierarchy, descendants and maximum depth; backend permissions, concurrency and integrity rules remain authoritative. Open and awaiting exact-head CI/security/governance checks.
- PR #97 and PR #99 were closed as superseded during clean branch recreation; their changes are preserved in PR #98 and PR #100 respectively.

The current active product implementation pull request is #103. Continue the exact-head CI/security/governance gate for all future pull requests.

### Merged engineering work
- PR #3 — upgrade `pnpm/action-setup` to v6; all five inspected checks passed before squash merge.
- PR #4 — upgrade `actions/checkout` to v7; all five inspected checks passed before squash merge.
- PR #1 — upgrade `actions/dependency-review-action` to v5; all five inspected checks passed before squash merge.
- PR #2 — upgrade `github/codeql-action` to v4; all five inspected checks passed before squash merge.
- PR #5 — upgrade `actions/setup-node` to v7; all five inspected checks passed before squash merge.
- PR #31 — verified tenant background-job envelope and execution context.
- PR #34 — deeply immutable tenant-context snapshots and validation.
- PR #35 — transaction cleanup semantics and live MongoDB replica-set CI; its run passed 54 API tests with zero failures and zero skips.
- PR #38 — authentication principal validation/snapshotting and tenant-aware route RBAC.
- PR #39 — CI, security and roadmap documentation reconciliation.
- PR #42 — ABAC trusted-principal decision-boundary validation.
- PR #43 — strict tenant repository update/aggregation boundaries, raw-collection access test, outbox hardening, dispatcher encapsulation and forward-only outbox validator migration.
- PR #44 — HTTP tenant-context interceptor lifecycle regression suite.
- PR #45 — fail-closed system-worker identity and append-only audit foundation. The verifier remains unconfigured; this is not production activation.
- PR #53 — credential-gated audited outbox worker boundary. Only `OutboxWorkerService` is exported; raw dispatcher/repository remain private. Requires both `outbox.dispatch` and `audit.write`; default verifier remains unconfigured and no scheduler is enabled.
- PR #51 — patched Fastify middleware and dependency graph; committed pnpm v9 lockfile; frozen-lockfile CI with read-only permissions and no CI self-mutation. The final exact head passed all five inspected checks before squash merge.
- PR #54 — fail-closed RS256 OIDC token verification, bounded HTTPS JWKS retrieval, server-controlled MongoDB tenant-membership directory, migration `0006`, tenant-specific entitlements and fresh MFA `auth_time` validation. All five required checks passed on the exact head before squash merge. No production issuer or membership-provisioning workflow is configured.
- PR #55 — live Nest/Fastify HTTP plus MongoDB replica-set tenant-isolation integration test. Verified tenant-specific create/list, cross-tenant read/update denial, spoofed tenant rejection, mandatory tenant selection and missing-credential rejection. Also fixed academic module MongoDB provider imports and deferred tenant collection binding until database initialization. All five required checks passed on the exact head; the API suite passed 171 tests with zero failures.
- PR #56 — signed RS256 system-worker credential verifier with bounded HTTPS JWKS retrieval/key refresh, issuer/audience/time validation, credential revocation checks and server-controlled worker permissions. Added migration `0007` for validated worker registry/revocation collections and shared audit-event indexes. Updated infrastructure boundary and migration regression tests after the first CI run exposed stale assertions. All five required checks passed on the exact head before squash merge. Production issuer, worker provisioning/revocation writer, insert-only audit role and scheduled runtime remain unconfigured.

- PR #57 — least-privilege MongoDB role definition for the system-worker identity, revocation, outbox and append-only audit collections. All four exact-head workflows passed before squash merge. The role script does not create a user or assign credentials.
- PR #58 — dedicated `SystemWorkerMongoService`/MongoClient used by worker verification, outbox repository and audit writing; requires only `SYSTEM_WORKER_MONGODB_URI`, with no fallback to the API database URI. Added fail-closed connection isolation tests. All four exact-head workflows passed before squash merge.
- PR #59 — reconciled the worker role/client implementation and roadmap documentation after PRs #57 and #58 merged.
- PR #60 — standalone one-shot Nest worker process with an isolated module graph, bounded outbox batch, HMAC-authenticated HTTPS webhook transport, redirect rejection and delivery timeout; all four exact-head workflows passed before squash merge. External scheduler, secret manager, receiver and production configuration remain unprovisioned.
- PR #61 — authenticated MongoDB least-privilege integration test and dedicated CI database. Proved allowed outbox/registry/revocation/audit operations and denied tenant-data/privilege-escalation operations. All 184 API tests and all four exact-head workflows passed before squash merge. Production role/user provisioning remains separate.
- PR #64 — live Nest/Fastify HTTP plus MongoDB replica-set tests for the actual academic calendar and organization APIs. Verified tenant-specific create/list, cross-tenant read/publish denial, cross-tenant organization-parent denial, tenantId body-spoof rejection and tenant-selection failures. All 185 API tests and all four exact-head workflows passed before squash merge.
- PR #65 — live transaction rollback tests proving academic calendar creation, organization creation and calendar publication do not commit when the transactional outbox append fails. All 186 API tests and all four exact-head workflows passed before squash merge.
- PR #66 — extended the live academic API integration test to verify successful calendar/organization mutations commit matching tenant-scoped outbox events, with no events for rejected cross-tenant operations. All 186 API tests and all four exact-head workflows passed before squash merge.
- PR #68 — hardened OIDC access-token validation with safe-integer timestamps, a one-hour maximum lifetime, fresh MFA timestamp checks and JWKS redirect rejection. All 188 API tests and all four exact-head workflows passed before squash merge.
- PR #69 — added required jti token revocation lookup, migration 0008 with TTL expiry, and an internal transactional revocation writer with platform audit records. Added live MongoDB replica-set integration coverage for idempotency, expiry and audit durability. All 195 API tests and all four exact-head workflows passed before squash merge.
- PR #70 — added authenticated POST /auth/logout, preserving verified token ID/expiry and allowing account/session logout without tenant selection while retaining bearer authentication. Verified revocation, audit persistence and rejection of subsequent requests using the same token. All 196 API tests and all four exact-head workflows passed before squash merge.
- PR #72 — added live MongoDB replica-set integration coverage proving revocation durability, subject binding, idempotent repeat logout, expiry handling and exactly one transactional audit event. Frozen-lockfile install, typecheck, build and all 197 API tests passed with zero failures/skips; Dependency Review, CodeQL and repository governance all passed on exact head `5e58f06ab42c390509301c56cda787dfaea9d621` before squash merge.
- PR #74 — strengthened OIDC verification by rejecting RSA signing keys below 2048 bits and enforcing authorized-party binding for multi-audience tokens (and validating `azp` whenever supplied). All four required exact-head workflows passed before squash merge; merged commit `3fce236981e311f6f88d062cb52ee1736da84e99`.
- PR #75 — added a live MongoDB replica-set concurrency test for eight simultaneous revocation requests, asserting exactly one durable revocation, seven idempotent no-op results, a revoked-token lookup and exactly one audit event. ULMS CI, Dependency Review, CodeQL and repository governance all passed on exact head `b97855ec96cc4548416fe001d4481b6d4b3aa547` before squash merge; merged commit `1814a9f994cc603ff8ce62a07ab3ad40cb8c89b4`.
- PR #76 — reconciled the roadmap with the PR #74/#75 identity-security deliveries and preserved evidence-based module accounting; all four required exact-head workflows passed before merge; merged commit `0b62d2155a536b3fc121a8f0b37869e5642e68d8`.
- PR #77 — hardened OIDC MFA assurance: the default accepted AMR value is the explicit `mfa` marker; single authentication methods (including `otp`, `hwk`, `webauthn`, `fido` and `swk`) are not treated as MFA without provider-specific semantic validation. Added regression tests and updated identity documentation. ULMS CI, Dependency Review, CodeQL and repository governance all passed on exact head `0c0032b791367a3eee93b132f9963f0c9e3cd27a` before squash merge; merged commit `40d76444adfcd939b30c79c01da76f0d4625dbd9`.

### Superseded pull requests
- PR #32 was closed after its immutable principal snapshot work was incorporated and strengthened in PR #38.
- PR #33 was closed after its outbox and tenant repository changes were rebased and merged through PR #43.
- PR #36 was closed after its ABAC decision-boundary work was rebased and merged through PR #42.
- PR #37 was closed after its interceptor lifecycle tests were rebased and merged through PR #44.

### Remaining repository gates
- PR #18 has been closed as superseded by merged PR #51. Its only changes were the pnpm lockfile and frozen-install CI, both now delivered by PR #51 with dependency remediation and passing verification.
- PR #28 is closed and merged; its readiness behavior must still remain fail-closed while trusted authentication is unconfigured.
- Dependabot PRs #8 and #9 are closed without merging; their latest inspected Dependency Review checks failed. They are not active PRs and must not be counted as open work. Regenerate or recreate dependency updates against current `main` when their transitive versions satisfy the package manager's minimum-release-age policy. Do not bypass that supply-chain delay or add broad exclusions merely to force an update.
- OIDC token verification, active tenant-membership lookup, jti revocation storage/lookup, current-access-token logout, RSA key-strength enforcement, authorized-party binding and explicit MFA-assurance recognition are implemented. No production issuer or account provisioning/status workflow is configured. Token introspection, refresh-token rotation, account-wide session invalidation, membership provisioning/administration, MFA enrollment/recovery and SAML federation remain outstanding.
- A signed RS256 system-worker verifier and registry/revocation/audit schema migration are implemented. A proposed role script and permission contract define collection-level least privilege (outbox find/update; worker and revocation find; audit insert). Merged PR #58 implements a separate SystemWorkerMongoService/MongoClient for the verifier, audit writer and outbox repository, using only SYSTEM_WORKER_MONGODB_URI and never falling back to the API URI. Merged PR #60 provides the standalone one-shot worker process and HMAC-authenticated HTTPS webhook transport; PR #61 proves the least-privilege action matrix against authenticated MongoDB in CI. The role remains unapplied in production pending production URI/user provisioning and repeat authorization tests against the deployment. Production issuer/JWKS configuration, worker registry provisioning, controlled revocation writer, external scheduler/secret-manager deployment, receiver idempotency, replay tooling and operational controls remain outstanding.
- Expand tenant-isolation integration coverage to remaining domain controllers, transaction rollback/concurrency, outbox consumers and background-worker execution; PR #55 covers the generic guarded HTTP path, PR #64 covers the actual academic calendar and organization APIs, PR #65 covers outbox-failure rollback, and PR #66 verifies committed tenant-scoped outbox events. Other domain controllers and worker-driven tenant propagation still require equivalent live tests.
- **Governance blocker:** GitHub's live branch endpoint confirms `main` is currently unprotected (`protected: false`; protection disabled). This is not merely unverified. The repository owner must enable a ruleset/branch protection requiring pull requests, the four required checks, and restrictions against force-push/deletion; then verify the effective configuration. The connected integration exposed read-only branch-protection inspection, not a safe write operation.

Do not bypass required checks or merge a PR with conflicts, stale head checks or unverified required gates.
## Progress accounting
- Workstreams: 17.
- Atomic modules in catalog v0.1.0: 91.
- In-progress modules: 6 (PLT-001, PLT-005, IAM-003, IAM-004, ACA-001 and INT-003).
- Fully implemented modules: 0.
- Verified modules: 0.
- Planned/not-started modules: 85.
- Remaining modules: 91 (includes in-progress work).
- Repository foundation, responsive frontend shell, API-backed academic screens and module catalog explorer are not counted as completed product modules. Remaining product-domain screens require their respective API contracts, authorization and acceptance tests.

Do not confuse workstreams with atomic modules. A module becomes fully implemented only when its complete scope and acceptance criteria are delivered; verification additionally requires passing tests, security/tenant checks and documentation evidence.

## Delivery sequence
1. **Resolve the `main` branch-protection blocker:** enable and verify a repository ruleset requiring pull requests and all mandatory CI/security/governance checks; prohibit force-push and deletion.
2. Reconcile PRs #8 and #9 after their transitive dependency versions clear the release-age policy; refresh Dependency Review and frozen-lockfile checks on exact current heads.
3. Complete production identity integration: configure the trusted OIDC issuer, implement token introspection and refresh-token rotation, account-wide session invalidation/status management, membership provisioning and MFA enrollment/recovery; the jti revocation store and current-token logout foundation are merged.
4. Deploy and test the merged standalone one-shot worker runtime; configure its external scheduler/secret manager and webhook receiver, then provision the system-worker issuer/JWKS, least-privilege worker registry records and controlled revocation writer; apply the proposed role only to a dedicated worker user; establish durable outbox delivery, replay controls and the bounded worker runtime.
5. Extend the live HTTP/MongoDB tenant-isolation suite across academic domain APIs, transaction rollback/concurrency, outbox consumers and background-worker tenant propagation.
6. Refine and implement the 91-module catalog with institutional requirements, acceptance criteria and module status tracking.
7. Implement MAC and MAD on shared platform foundations, then integrations, developer APIs/SDKs and offline/device capabilities.
8. Verify deployment, security, backup, recovery and operational readiness.

Preserve approved architecture and interface. Any change requires a documented decision.


## Academic organization lifecycle delivery reconciliation (2026-12-10)

The institutional organization module remains **in progress**, but the earlier roadmap entries that described archive, restore and reparenting as outstanding are superseded by merged PRs #94–#103:

- PR #94/#95: tenant-scoped, permission-guarded name updates with optimistic concurrency, transactional outbox publication and frontend inline editing.
- PR #96/#98: leaf-only soft archival, active-child prevention, parent-version serialization, transactional outbox publication and frontend archive action.
- PR #100: parent-first restoration with dedicated authorization, strict concurrency validation, active-parent/type checks, parent-version serialization and transactional outbox publication.
- PR #101: archived-record listing and frontend restore workflow, including archived children beneath active parents.
- PR #102/#103: concurrency-safe subtree reparenting API and constrained frontend Move editor, with cycle/depth checks, descendant ancestry recalculation, parent locking and transactional outbox publication.
- All five required exact-head checks (CodeQL, TypeScript/JavaScript analysis, workspace install/typecheck/build, dependency review and governance documents) passed for PRs #100–#103 before merge.
- Remaining organization work: broader browser/accessibility acceptance, production operational evidence, historical effective dates and institutional policy rules. Do not mark PLT-005 complete until its full acceptance criteria are met.

The current catalog accounting remains 91 total modules: 7 in progress, 84 planned, 0 fully implemented and 0 verified. Frontend representation of all 91 modules is navigation/scope coverage, not implementation completion.


## Academic calendar concurrency increment (2026-12-10)

- Draft academic term replacement now requires a canonical `expectedUpdatedAt` token, checks the tenant-scoped calendar version inside the transaction, and includes the version in the MongoDB compare-and-set filter.
- Successful term updates advance `updatedAt` monotonically, emit `academic.calendar.terms.updated` in the same transaction, and return a clear stale-editor message in the approved frontend.
- Focused validation/service tests and live MongoDB replica-set HTTP coverage include successful updates, stale-write rejection, cross-tenant denial, version advancement and tenant-scoped outbox events.
- ACA-001 remains in progress; version history, term lifecycle transitions, institutional date rules and timetable/enrolment integration remain outstanding. Catalog accounting remains 91 total, 7 in progress, 84 planned, 0 fully implemented and 0 verified.


## Academic calendar metadata editing increment (2026-12-10)

- Draft calendar metadata can be updated through a permission-guarded API using a canonical `expectedUpdatedAt` token and MongoDB compare-and-set. Existing term dates are revalidated against revised calendar boundaries; duplicate year codes and stale versions are rejected.
- Metadata changes advance the calendar version monotonically and publish `academic.calendar.updated` through the transactional outbox in the same transaction.
- The approved frontend adds a draft-only Edit details form, preserves the inclusive end-of-day boundary, and clears unsaved calendar drafts on sign-out.
- Focused validation/service tests, live replica-set tenant-isolation and stale-write tests, and an outbox-failure rollback test are included. PR #115 merged as `0f34142170572e2e409daafa410c29d5d628851f`; all five exact-head CI/security/governance checks passed before merge.
- ACA-001 remains in progress; version history, term lifecycle transitions, institutional date rules and timetable/enrolment integration remain outstanding.


## Post-merge academic calendar documentation consistency (2026-12-10)

- PR #115 merged the draft calendar metadata API and frontend editor; PR #118 reconciled the catalog, module register, frontend status and roadmap evidence.
- The calendar specification and root project summary are aligned with the merged implementation: metadata editing and bounded term replacement both use canonical optimistic-concurrency tokens, and domain updates publish transactional outbox events.
- ACA-001 remains in progress. Version history, archival/reopen, registration and examination windows, holidays/institution rules, timetable/enrolment integration and full production acceptance remain outstanding.
- The module baseline remains 91 total, 7 in progress, 84 planned, 0 fully implemented and 0 verified. No module completion is inferred from this feature merge.



## Academic calendar lifecycle increment (2026-12-10)

- Adds permission-guarded `PATCH /academic/calendars/:id/archive` and `/reopen` operations with strict version-token validation and MongoDB compare-and-set.
- Published calendars cannot be archived while any academic term is active. Reopening is restricted to calendars that were previously published; both transitions preserve calendar/term data and emit transactional outbox events.
- The approved frontend exposes Archive for published calendars and Reopen for archived calendars, with explicit confirmation and backend-authoritative eligibility checks.
- Focused service/validation tests, replica-set HTTP coverage for active-term blocking, cross-tenant denial, stale-version rejection and successful lifecycle transitions, plus outbox rollback coverage are included. Exact-head checks are required before merge.
- ACA-001 remains in progress; version history, term lifecycle transitions, institutional date policies and timetable/enrolment integration remain outstanding.


## Academic term lifecycle transition increment (2026-12-10)

- Adds permission-guarded activation of scheduled terms in published calendars; a calendar may have at most one active term.
- Adds permission-guarded completion of the active term. Both operations require the current calendar `expectedUpdatedAt` version, advance the version monotonically and publish dedicated transactional outbox events.
- The approved frontend exposes Activate and Complete actions for eligible terms; it explains that archival is blocked while a term is active.
- Focused service tests and live replica-set HTTP coverage include cross-tenant denial, single-active-term enforcement, activation/completion, archive blocking while active, and outbox rollback on activation failure. Exact-head checks are required before merge.
- ACA-001 remains in progress; version history, term cancellation/rollback, institutional date policies and timetable/enrolment integration remain outstanding.


## Post-merge term lifecycle and roadmap reconciliation (2026-12-10)

- PR #127 merged as `a24a20f7f0b859203c70803273b733eb956e05bd`; exact-head Repository governance, Dependency review, CodeQL and ULMS continuous integration workflows all passed on head `d7b270bca617e1307be00411ab3ff432cf0c40aa`.
- The merged increment adds permission-guarded scheduled-term activation (one active term per calendar) and active-term completion, each protected by the current `expectedUpdatedAt` token and a transactional outbox event. Archive remains blocked while a term is active.
- PR #125 merged as `7a7ee03c0fde00d05ba99c17b93b96b75847afff`; all four exact-head governance, CI, CodeQL and Dependency Review workflows passed. It reconciles the archive/reopen delivery and retains immutable version history as outstanding.
- A follow-up audit found that PR #123 and PR #126 were closed unmerged; their missing immutable revision-history functionality was restored on current main by PR #130 (`4940ab2b559e43d75727b7f3d2a91e8a6d9cca53`) without losing PR #127 behavior. Issue #128 was closed as completed after exact-head CI, CodeQL, Dependency Review and repository governance passed.
- ACA-001 remains in progress. Version history, term cancellation/rollback, institutional date rules and timetable/enrolment integration remain outstanding. Catalog accounting remains 91 total, 7 in progress, 84 planned, 0 fully implemented and 0 verified.


## Immutable academic calendar history — merged delivery (2026-12-10)

- PR #130 merged as `4940ab2b559e43d75727b7f3d2a91e8a6d9cca53`, from exact head `97b8e0e9517d76b1016990f3315250a3c697080f`.
- Exact-head Repository governance, Dependency Review, ULMS continuous integration and CodeQL all passed. Workspace CI included frozen dependency installation, TypeScript typecheck, workspace build and the complete test suite; CI also started MongoDB replica-set services for integration tests.
- Migration `0009-academic-calendar-revisions` establishes strict tenant-scoped revision storage and indexes. Successful create, metadata update, term update, publish, term activation/completion, archive and reopen operations persist immutable snapshots in the same transaction as the mutation and outbox event.
- The API exposes bounded tenant-authorized revision history. The frontend provides a responsive history viewer, pagination, and clears history state on sign-out or institution change.
- Integration coverage verifies cross-tenant denial, all lifecycle snapshots, ordered multi-page cursor boundaries, invalid limit/cursor rejection and rollback when the transactional outbox fails.
- Issue #128's implementation scope is delivered by PR #130; close that tracking issue with this merge evidence. Do not mark ACA-001 complete: institutional date rules, term cancellation/rollback, restore-from-history, timetable/enrolment integration and wider academic acceptance remain open.
- Catalog accounting remains unchanged: 91 total modules; 6 in progress; 85 planned; 0 fully implemented; 0 verified; 91 remaining including in-progress work. A feature increment does not imply atomic module completion.


## Academic calendar governance backlog (2026-12-10)

- Issue [#133](https://github.com/developulms/ulms/issues/133) now tracks the remaining ACA-001 scope: effective-dated institutional date policies (including registration/examination windows and holidays), safe term cancellation/rollback, guarded restore from immutable revisions as a new audited mutation, and timetable/course-offering/enrolment integration.
- The issue defines required tenant isolation, dedicated authorization, optimistic concurrency, atomic outbox/audit behavior, append-only revision history, migration and live replica-set acceptance. It is a backlog definition, not an implementation claim.
- ACA-001 remains in progress; the 91-module accounting is unchanged (7 in progress, 84 planned, 0 fully implemented, 0 verified).


## Academic calendar policy draft editing (2026-12-10)

- Implementation branch `feat/academic-calendar-policy-draft-editing` adds a permission-guarded draft-policy update endpoint using a canonical `expectedUpdatedAt` token and tenant-scoped MongoDB compare-and-set.
- Policy code is immutable within a version; published and retired policy versions cannot be edited. Successful draft updates advance the version token and emit a transactional outbox event atomically with the policy mutation.
- Older draft records without `updatedAt` remain editable once using their immutable `createdAt` timestamp as the initial concurrency token.
- Focused tests cover successful edits, stale tokens, immutable policy code, published-policy rejection and transactional outbox wiring. Exact-head CI, CodeQL, Dependency Review and repository governance are required before merge.
- This is one policy-authoring increment only. Policy audit evidence/history and policy retirement are now delivered in PRs #140–#142. Full registration/examination-window and holiday enforcement, live concurrent-publisher/retirement replica-set acceptance, term cancellation/rollback and guarded revision restore remain outstanding. ACA-001 stays in progress; module counts are unchanged.


## Academic calendar policy pinning (2026-12-10)

- PR candidate branch `feat/academic-calendar-policy-pinning` adds migration `0012` for an optional immutable `policyRef` on tenant calendars and a tenant/policy/status lookup index.
- Calendar creation may pin a published policy version by ID. The stored reference captures policy ID, policy code and version in the same transaction as calendar creation, its immutable first revision and the transactional outbox event.
- Pinned calendars revalidate policy publication state, timezone, effective date boundaries, local academic-year boundary, term count, term duration and inter-term gaps calculated in institutional local calendar days during draft metadata changes, term replacement and calendar publication.
- Existing calendars without a policy pin remain compatible. Policy selection is optional in this increment; registration/examination-window and holiday enforcement is not yet integrated with dependent workflows.
- Focused tests cover policy pin persistence, immutable revision capture, unpublished-policy rejection, term-rule rejection and revalidation on term updates. Exact-head CI, CodeQL, Dependency Review and repository governance are required before merge.
- ACA-001 remains in progress; live replica-set concurrency/rollback acceptance, term cancellation/rollback, guarded history restore and timetable/enrolment integration remain open. Policy audit evidence/history and retirement are delivered in PRs #140–#142. Module counts remain 91 total, 7 in progress, 84 planned, 0 fully implemented and 0 verified.


### Academic calendar policy audit (2026-12-10)

- PR candidate `feat/academic-calendar-policy-audit` adds migration `0013` for strict tenant-scoped policy audit records.
- Policy draft creation, optimistic-concurrency draft editing and publication append an audit record in the same MongoDB transaction/session as the policy state mutation and outbox event.
- Records identify tenant, policy ID/code/version, action, actor and occurrence time; draft edits additionally capture prior/resulting update timestamps.
- The tenant-scoped audit repository exposes insertion only; production database roles must still enforce insert-only permissions. The read-only audit-history endpoint is delivered in PR #141. Live replica-set rollback acceptance remains outstanding.
- ACA-001 remains in progress. Module accounting remains 91 total, 7 in progress, 84 planned, 0 fully implemented and 0 verified.


### Policy audit history API (2026-12-10)

- PR #141 (`feat/academic-calendar-policy-audit-history-api`) delivers `GET /academic/calendar-policies/:policyId/audit`.
- The endpoint requires `academic.calendar.policy.audit.read`, verifies the policy is tenant-owned, and returns at most 100 records per request.
- Stable descending pagination uses the paired canonical ISO timestamp and record-ID cursor; audit records remain read-only.
- Exact-head CI, CodeQL, Dependency Review and repository governance passed; PR #141 is merged. ACA-001 remains in progress; module accounting remains unchanged.


### Guarded policy retirement (2026-12-10)

- PR #142 (`feat/academic-calendar-policy-retirement`) delivers a reasoned retirement endpoint protected by `academic.calendar.policy.retire` and canonical optimistic concurrency.
- Migration `0014` extends the strict audit validator and requires a 10–500 character reason for every retirement audit event.
- Retirement, new calendar policy pinning and policy publication share the tenant/policy-code guard. A retired policy cannot be newly pinned; existing calendars retain and continue validating their immutable policy version.
- Audit evidence and `academic.calendar.policy.retired` outbox events are committed with the policy state transition.
- Exact-head CI, CodeQL, Dependency Review and governance passed; PR #142 is merged. Live replica-set race/rollback acceptance remains open.


### Guarded academic-term cancellation and dependency lifecycle (2026-12-10)

- PR #143 (`feat/academic-calendar-term-cancellation`) merged as `551680dc485b0cc1b15d8b7f5ed760b78b5daf40`, adding migration `0015`, the reasoned cancellation endpoint, and a tenant-scoped dependency registry plus per-term serialization guards.
- Cancellation is restricted to scheduled terms in published calendars, requires `academic.calendar.term.cancel`, a canonical optimistic-concurrency token and a 10–500 character reason.
- Active timetable, course-offering, enrolment, attendance, assessment or finance dependency records block cancellation.
- Dependency registration/release and cancellation advance the same tenant/calendar/term guard within their transactions, so these operations serialize rather than allowing a registration to race past cancellation.
- Successful cancellation updates the calendar, appends a reason-bearing immutable revision and writes the outbox event in one transaction.
- The API enables downstream modules to register/release dependencies, but their automatic integration is not yet complete. Live replica-set race/rollback acceptance, cancellation compensation, policy registration/exam/holiday enforcement and frontend management remain open.
- Exact-head ULMS CI, CodeQL, Dependency Review, repository governance and required governance documents all passed before merge. Post-merge main workflows are being verified. ACA-001 remains in progress and module accounting remains unchanged.


### Guarded historical draft revision restore (2026-12-10)

- PR #145 (`feat/academic-calendar-guarded-revision-restore`) merged as `e4d9cebdad849ef6429af88ae375cf198d295977`, adding migration `0016` and `POST /academic/calendars/:calendarId/revisions/restore`.
- Restore is permission-guarded, requires an explicit source revision, canonical current `expectedUpdatedAt` and bounded reason, and creates a new immutable revision rather than mutating history.
- Only draft calendars and draft source snapshots with scheduled-only terms are eligible. Active downstream dependencies block restore; published/archived calendars and activated/completed/cancelled terms cannot be rolled back.
- Restored dates, timezone, terms, academic-year identity and any immutable policy pin are revalidated. Tenant, calendar identity, creation attribution and lifecycle state are preserved.
- Outbox event, calendar compare-and-set and new reasoned revision share one MongoDB transaction.
- Exact-head ULMS CI, CodeQL, Dependency Review, repository governance and required governance documents passed before merge. Post-merge main workflows are being verified. Live replica-set race/rollback acceptance, automatic downstream dependency adapters, cancellation compensation, policy registration/examination-window/holiday enforcement and frontend restore controls remain open. ACA-001 remains in progress; module accounting remains 91 total, 7 in progress, 84 planned, 0 fully implemented, 0 verified.


### Internal dependency-writer serialization hardening (2026-12-10)

- PR #147 (`fix/serialize-internal-term-dependency-writes`) merged as `d98e31b5d725c0a0d41e3e8887cf846ae77ec35b`; it updates the shared `AcademicTermDependencyService` so registration and release advance the same tenant/calendar/term guard as the calendar HTTP endpoints and cancellation workflow.
- This closes the internal cross-domain write path that could otherwise bypass cancellation's serialization guard.
- A MongoDB replica-set integration test races internal dependency registration against term cancellation and asserts the invariant: cancellation and an active dependency can never both commit.
- Exact-head ULMS CI, CodeQL, Dependency Review, repository governance and required governance documents all passed before merge. Post-merge main workflows are being verified. This is a hardening increment; ACA-001 remains in progress and module accounting is unchanged.


### Policy-governed registration, examination and holiday constraints (2026-12-10)

- PR #149 (`feat/academic-calendar-policy-windows-holidays`) merged as `5df92f8c3de4586594823c3688d2edc06098999d`, adding optional paired registration/examination window dates to academic terms and migration `0017` for strict calendar/revision schema support.
- Pinned policies now enforce maximum inclusive local-day window lengths, disable windows when the configured maximum is zero, constrain windows to the policy effective period, and reject window/holiday overlap.
- Calendar and term start/end boundaries cannot fall on institutional holidays; terms may still span holidays. Calculations use the pinned policy timezone.
- Creation, draft metadata/term edits, publication and guarded historical restore revalidate these constraints. Restore preserves the optional window dates.
- Exact-head ULMS CI, CodeQL, Dependency Review, repository governance and required governance documents passed before merge. Post-merge main CI is being verified. Frontend term-window fields and policy pinning are delivered in PR #151. Actual registration/examination scheduling integration, live replica-set competing-publication/audit-outbox-rollback/restore race and rollback acceptance and broader downstream holiday-aware workflows remain open. ACA-001 remains in progress; module accounting remains unchanged.

### Academic calendar policy-window frontend increment (2026-12-10)

- The academic-calendar workspace loads published tenant-scoped policy versions and allows an optional immutable policy pin during draft calendar creation.
- Existing calendar rows display the pinned policy code/version.
- Draft term create/edit forms expose registration and examination date pairs; the calendar table displays configured windows.
- The frontend submits only complete date pairs. Policy effective-period, maximum-duration, timezone and holiday validation remains backend-authoritative.
- Policy authoring/editing/publication/retirement/audit administration, cancellation/dependency/restore controls, actual registration/examination scheduling integration, downstream dependency adapters and live replica-set policy/audit/restore race/rollback acceptance remain outstanding.
- This is a frontend workflow increment, not a module-completion claim. ACA-001 remains in progress; module accounting remains unchanged.


### Academic calendar frontend and API-surface reconciliation (2026-12-10)

- PR #151 (feat(web): add academic policy pinning and term windows) merged as 74105c525ae9a4d66ccb1a047967bfeaa65617bd. The workspace now loads published tenant-scoped policies, supports optional immutable policy pinning on draft creation, displays policy code/version, and edits/displays paired registration and examination date windows. This does not add policy administration, audit, cancellation, dependency or restore controls.
- PR #153 (fix(api): expose guarded policy retirement endpoint) merged as e857b2819526208e864861999a81f791cca38635. The previously service-only retirement operation is now reachable through POST /academic/calendar-policies/:policyId/retire, protected by its dedicated permission and controller contract test. The existing tenant-scoped CAS, policy guard, audit and outbox transaction are retained.
- The module catalog and frontend/module status documents are reconciled to these deliveries. Actual registration/examination scheduling integration, automatic dependency adapters, cancellation compensation, policy/audit/cancellation/dependency/restore administration UI, live replica-set policy/audit/restore race/rollback acceptance, production audit-role enforcement and identity-provider browser E2E/accessibility remain outstanding.
- ACA-001 remains in progress; module accounting remains 91 total, 7 in progress, 84 planned, 0 fully implemented and 0 verified.


### Policy lifecycle replica-set verification and retirement request hardening (2026-12-10)

- PR #155 merged as 82433358ae2c54f72487e246fb2f13353c6768d9. A real MongoDB replica-set HTTP integration test runs the registered migration set and exercises tenant-scoped policy draft creation, optimistic editing, publication, retirement, audit-history reads, foreign-tenant denial and persisted audit/outbox records. All exact-head checks and post-merge main CI, CodeQL and repository governance passed.
- PR #156 merged as 243cc9410121b4d386817d896a0e8d3168beade5. The policy-retirement controller now rejects absent, null, array and primitive request bodies with 400 Bad Request rather than an unhandled server error. The service remains authoritative for bounded reason and canonical concurrency-token validation; exact-head checks passed.
- PR #157 merged as a77e22a8c5809260533060cae97aab47d8d8dcfb. A real MongoDB replica-set race test verifies retirement and new calendar policy pinning serialize on the same tenant/policy-code guard: no new calendar can pin a policy after retirement, while a previously committed immutable pin remains valid. All five exact-head checks passed; post-merge main CI, CodeQL and repository governance are being verified.
- Remaining live acceptance: concurrent competing policy publication, audit/outbox rollback fault injection, and revision-restore race/rollback. PR #147 already verifies the real replica-set dependency-registration/cancellation race. Downstream dependency adapters, cancellation compensation, policy administration and cancellation/dependency/restore UI, production insert-only audit role provisioning and identity-provider browser accessibility/E2E remain open.
- ACA-001 remains in progress; module accounting remains 91 total, 7 in progress, 84 planned, 0 fully implemented and 0 verified.


## Frontend delivery update — 2026-12-11

The following verified increments are merged into the current development mainline:

| Phase | Delivery | Evidence |
|---|---|---|
| 105 | 22 additional domain workspace destinations linked to the canonical module catalogue; explicitly documented as workspace foundations, not completed workflows | PR #193, merge 92744aee |
| 106 | Recovered MAC demo-data, authorization-policy and audit consoles, MAD operations overview, shared UI primitives and responsive styles reconciled into the active app | PR #196, merge 3d4fd5d3 |
| 107 | Shared accessible domain-workspace layout and tab relationships | PR #197, merge a2f1de48 |
| 108 | Validated shareable workspace query navigation with browser history support | PR #198, merge ccd53e0f |
| 109 | Gradebook assessment API response validation and stale-request protection | PR #199, merge 50d07723 |
| 113–114 | Frontend test foundation and academic API contract tests | PR #211, merge 8161d1cc |
| 116 | Student released-results pagination integrity; separate MAC environment and frontend test improvements were also delivered in adjacent increments | PR #214, merge 1213fefc; see phase-specific docs |
| 117 | Dedicated Faculty Workspace navigation | PR #216, merge 56cac039 |
| 118 | Dedicated Academic Administration, University Management and Platform Operations workspaces | PR #217, merge 48f65d76 |
| 119 | API-backed versioned academic calendar policy management, publishing, retirement and audit history | PR #218, merge e5ee32f4 |
| 121 | Tenant-scoped academic term dependency listing, registration and reasoned release, integrated into published calendar terms | PR #221, merge 7426e496 |
| 122 | 91-module frontend coverage matrix and canonical module-catalogue guard are under review | PR #222; do not count as merged until checks pass and merge is confirmed |

**Current frontend boundary:** The application has real authenticated workflows for academic calendars and terms, calendar policies and dependencies, academic organization hierarchy, Gradebook assessment setup/opening and student released-results history. Other catalogue areas still need their own domain APIs, responsive user journeys, authorization/audit contracts, tests and acceptance evidence. The 91-module catalogue remains 7 In progress, 84 Planned, 0 fully implemented and 0 verified; navigation and shared foundations do not change these completion counts.

**Outstanding broad frontend work:** course catalogue and offerings; curriculum; admissions and enrolment; full Gradebook score entry/moderation/results publication; timetable and attendance; learning content and assignment workflows; student/staff lifecycle; transcripts and records; finance/payments; library; communications; full MAC control-plane and MAD telemetry; integrations/developer ecosystem; offline/device synchronization; reporting/search; AI gateway, agents, marketplace and partners. These must be implemented as real tenant-scoped workflows, not simulated dashboard cards.


## Frontend recovery and Gradebook execution update — 2026-12-12

The recovered public `helloinnovators4/ulms` repository was re-inspected recursively and compared with current `developulms/ulms`. The verified source-tree counts are inventory counts only (392 recovered entries; 445 current-main entries), not completion metrics. Recovered Gradebook Phases 43–89 were mapped against the current service/controller/UI; source findings and safe-port constraints are recorded in `docs/recovery/recovered-gradebook-source-parity-phase-147.md` and `docs/reconciliation/recovered-gradebook-parity-audit.md`.

| Phase | Delivery | Evidence / status |
|---|---|---|
| 147 | Recovered repository tree, Gradebook Phase 43–89 parity, architecture and open-source reuse research saved | PR #298 merged; PR #303 merged |
| 148 | Assessment publication and deterministic weighted course-result calculation with trusted active roster | PR #300 merged |
| 149 | Public frontend library research and license/tenant-isolation adoption safeguards | PR #303 merged; no new runtime dependency introduced |
| 150 | Course-offering-bound immutable grading scheme versions; strict migration 0024; draft/create, atomic activation/replacement and retirement; connected Grading tab | PR #304 merged |
| 151 | Active scheme result mapping; exact scheme provenance; conditional grade/grade-point Results UI; fail-closed invalid scheme validation | PR #307 merged |
| 152 | Immutable course-result snapshots, SHA-256 integrity verification, strict migration 0025, bounded cursor history and snapshot workspace | Implementation branch under verification; do not mark merged until PR checks and merge are confirmed |

**Current Gradebook boundary:** assessment/roster/score/submission/moderation/reopening/publication, weighted calculation, versioned grading schemes, active scheme mapping and course-level immutable snapshots are now connected. Institutional release/supersession/revocation, student released-result history/self-service, transcript issuance, academic-period GPA/CGPA/classification, appeals/resits and complete recovered Gradebook parity remain open.

**Open-source acceleration decision:** keep ULMS's React/TypeScript/Vite/Tailwind and NestJS/Fastify/MongoDB foundations. Reuse headless libraries selectively only after exact-version, peer dependency, license, security, accessibility, bundle and tenant/session isolation review. Open edX and Frappe Education remain workflow/architecture references, not frameworks to import wholesale. Research register: `docs/research/open-source-source-register.md`.

**Module accounting:** 91 total; 7 In progress, 84 Planned, 0 fully implemented, 0 verified at the last verified baseline. These Gradebook increments do not complete the Gradebook module or change the 91-module completion counts. Do not equate navigation, a single workflow, or a backend endpoint with module completion.


## IAM-001 session lifecycle increment — 2026-12-21

Browser OIDC Authorization Code + PKCE, authenticated membership discovery and tenant selection, authenticated session lookup, and audited access-token logout/revocation are present. The revocation record and audit event are written transactionally and the replica-set integration suite verifies that a revoked token cannot authenticate subsequent requests. IAM-001 is now **In progress**, not complete: refresh-token rotation, idle/absolute expiry, account-wide session invalidation, recovery, production identity-provider provisioning and browser end-to-end acceptance remain open.


## INT-002 webhook intake verification increment — 2026-12-21

A reusable raw-body HMAC-SHA256 verification policy now authenticates signed webhook envelopes with constant-time comparison, bounded timestamp freshness, duplicate-header rejection and strict event-envelope validation. INT-002 is **In progress**. HTTP intake mounting, trusted tenant secret resolution, durable event-ID idempotency, replay monitoring, key rotation and replica-set HTTP acceptance remain open.


## IAM-006 user lifecycle policy increment — 2026-12-21

The new lifecycle policy defines bounded invitations, subject-only unexpired acceptance, suspension/reactivation, terminal deactivation, reason requirements and optimistic version checks. IAM-006 is **In progress**; identity linking, invitation delivery, transactional persistence/audit, authorization, downstream session revocation and browser acceptance remain open.


## IAM-002 MFA assurance and privileged step-up increment — 2026-12-21

The existing trusted OIDC resolver preserves signed ACR/AMR/auth_time context and the platform-admin step-up policy checks explicit MFA method semantics and freshness. Privileged MAC services perform step-up together with grant/scope authorization and transactionally audit success and denial. IAM-002 remains **In progress**; provider-managed factor lifecycle, complete sensitive-route inventory and live IdP/browser acceptance remain open.


## OPS-004 backup and restore policy increment — 2026-12-21

The new backup/restore policy validates immutable checksum-backed manifests, secret references, retention, tenant scope, independent approval, RPO and maintenance windows. OPS-004 is **In progress**; storage-provider integration, scheduling, KMS, restore execution, regular drills, disaster recovery and measured RPO/RTO remain outstanding.


## OFF-002 IndexedDB local persistence increment — 2026-12-21

The scoped IndexedDB cache now revalidates stored entry identity, tenant/user partition, allowlisted resource kind, TTL and sensitive-field rules; malformed or expired entries are purged. OFF-002 is **In progress**; browser E2E, quota/version migrations, cross-tab coordination and durable sync/conflict resolution remain outstanding.


## IAM-007 audit event envelope increment — 2026-12-21

The shared versioned audit envelope validates trusted actor/tenant attribution, bounded metadata, sensitive-field exclusions and integrity digest. IAM-007 is **In progress**; transactional writer integration, complete producer coverage, keyed tamper evidence, retention/legal hold and end-to-end search/MAC/MAD acceptance remain outstanding.


## MAC-002 platform configuration policy increment — 2026-12-21

The API now validates versioned platform/tenant configuration revisions, Vercel target metadata, public values, secret references and separate production approval. MAC-002 is **In progress**; the MAC UI, transactional revision store, automatic Vercel synchronization, drift detection and rollback remain open.


## OPS-003 alert-policy strict-input hardening — 2026-12-22

PR #1001 hardened health-alert rule and sample parsing against symbol keys, non-enumerable fields and accessor-backed properties, with adversarial tests proving getters are not invoked. OPS-003 remains In progress; telemetry collection, durable alert state, routing, escalation, acknowledgement, recovery history and incident workflows remain outstanding. MAD-001 remains partial and unaccepted.


## FIN-002/PPL-004 documentation checkpoint — 2026-12-22

PR #1009 synchronized the module specs and register for FIN-002 and PPL-004. Their existing policy foundations remain partial. PR #1010 merged the linked compensating reversal policy for FIN-002 after all five exact-head workflows passed; transactional posted-state and one-time reversal enforcement remain outstanding. Mainline remains 91 In progress / 0 Planned / 0 accepted / 0 verified.


## 2026-12-22 post-PR #1010 update

PR #1010 merged FIN-002 linked compensating reversal policy at `ca23926dfee6f46698c787c6d4f8a80d528a4c43`; exact-head CI, CodeQL, dependency review, API container build and governance passed. The module remains partial. Durable transaction integration and replica-set acceptance remain open. PR #1011 reconciled the research audit.


## PPL-001 student profile vertical slice — 2026-12-22 (proposed PR #1012)

The current-mainline rebased increment mounts the tenant-scoped StudentProfileController/Service and student portal workspace, adds strict migration 0055 after the already-used 0053/0054 sequence, and includes service, HTTP, migration and frontend contract/workspace tests. This remains a partial vertical slice pending exact-head CI/security, field-level privacy/consent, permission provisioning, lifecycle completeness and browser/replica-set acceptance. Do not count the module as accepted.


### PPL-001 mainline update — PR #1012

PR #1012 merged the tenant-scoped student profile API, migration 0055 and student portal workspace after all five exact-head workflows passed. PPL-001 remains In progress and is not accepted as a whole module; privacy/consent lifecycle, full browser E2E and production operations remain open.


## COM-001 current-mainline integration proposal

The proposal rebases the tenant announcement API and AnnouncementWorkspace onto current mainline, mounts the workspace on the communications route, allocates migration 0056 after existing mainline migrations 0052–0055, and adds transactional outbox and optimistic lifecycle operations. It remains partial pending exact-head CI/security, authoritative audience resolution, scheduled publishing, delivery provider integration and complete browser/replica-set acceptance.


## Global ecosystem research refresh — 2026-12-23

The full current research and implementation audit is published in [ULMS global ecosystem research and implementation audit — 2026-12-23](../research/ULMS-global-ecosystem-research-and-implementation-audit-2026-12-23.md). It covers 1EdTech Edu-API/LTI/QTI/CASE/Caliper/Common Cartridge/Open Badges/CLR; EUDI and GDPR; EU AI Act educational risk classification; WCAG 2.2; MongoDB transactions and Change Streams; OpenTelemetry; and extensible platform architecture. It maps these research inputs to all 16 ULMS workstreams and records current implementation boundaries.

## PPL-001 merged vertical slice — 2026-12-23

PR #1012 merged as `c4052927e234fe981e7568a44bdf0e10ff88030`. The exact PR head passed ULMS CI, CodeQL, Dependency Review, API container build and repository governance. It includes the tenant-scoped student-profile API, PeopleModule registration, migration 0055, optimistic/idempotent writes with transactional outbox events, student portal workspace, and service/migration/HTTP/frontend tests. PPL-001 remains partial; permission provisioning, field-level privacy/consent/legal basis, broader record lifecycle and browser E2E remain open. No module acceptance count changes: 0 fully accepted, 0 verified.


## Additional cross-cutting growth workstream

The [ULMS Marketing & Advertising Growth Workstream](workstream-marketing-advertising-growth.md) defines provider-neutral campaign management for ULMS and authorized institutional tenants, plus external promotion through optional advertising channels. It is a separately proposed cross-cutting workstream and does not change the canonical 91-module product-domain count. See the [Marketing, Advertising & Growth Architecture](../marketing/ULMS-MARKETING-ADVERTISING-GROWTH-ARCHITECTURE.md) and [ChatGPT Ads integration strategy](../marketing/ULMS-CHATGPT-ADS-INTEGRATION-STRATEGY.md).