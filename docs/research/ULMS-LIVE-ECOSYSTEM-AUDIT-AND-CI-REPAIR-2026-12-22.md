# ULMS live ecosystem audit and CI repair checkpoint — 22 December 2026

## Scope and evidence boundary

This checkpoint records a live inspection of both connected ULMS repositories, the canonical 91-module register, recent GitHub Actions runs, and current global standards references. It is an engineering checkpoint, not a production-readiness declaration, certification claim, or claim that all 91 modules are complete.

## Live repository inventory

| Repository | Default branch | Recursive tree entries | Frontend source paths | API/service paths | Documentation paths | Current connected access |
|---|---|---:|---:|---:|---:|---|
| developulms/ulms | main | 1,102 | 280 | 483 | 288 | Admin/maintain/push |
| helloinnovators4/ulms | main | 522 | 100 | 180 | 16 | Pull/read-only |

The canonical development repository is the writable delivery target. The recovered repository remains a source of unique implementation and acceptance evidence. The two trees are not interchangeable. Preserve original-only MongoDB, migration, security, backend, frontend and test evidence until each item has a reviewed disposition and equivalent acceptance evidence. The current connected original-repository account has pull-only access; do not claim a mirror write or cross-repository synchronization.

The previous research baseline recorded 1,101 paths for the development tree. The live recursive tree now returns 1,102 entries. This one-entry difference should be reconciled in the next parity inventory; path counts are structural metrics, not completion measures.

## Canonical module status

The canonical module data and catalogue independently contain 91 unique atomic modules across 16 workstreams:

- 64 In progress
- 27 Planned
- 0 fully implemented and verified

The frontend traceability matrix has 91 rows and is checked against the canonical catalogue for IDs, names, workstreams, status, route, dependencies and evidence-gated acceptance. A module remains unverified until its complete applicable workflow, tenant/authorization controls, persistence and concurrency, audit/outbox, negative tests, browser/accessibility, documentation and exact-head CI evidence are accepted. Status counts are not a substitute for this evidence.

The recovered repository's 57 In progress / 34 Planned snapshot remains divergent and must not be silently promoted to the canonical status. Continue file-by-file and subsystem-by-subsystem reconciliation.

## CI failure diagnosis and repair

The latest main-branch CI run observed during this audit was run 50922929203 on commit 48f63335b73d2a1c6ef6339bbd85a443e69f07b7. Dependency installation, TypeScript typecheck and workspace builds passed; the frontend test step failed. The test log reports 623 passing and three failing tests:

1. `apps/web/src/module-catalog.test.mjs`: stale expected count 63/28.
2. `apps/web/src/module-catalog-integrity.test.mjs`: stale expected count 63/28 in the 16-workstream delivery split assertion.
3. `apps/web/src/module-catalog-integrity.test.mjs`: stale expected count 63/28 in the frontend traceability matrix status-count assertion.

The canonical catalogue and traceability data contain 64/27. The repair changes only these stale assertions and their test description to 64/27; it does not change module statuses, module scope, acceptance evidence or implementation claims. Re-run the exact-head CI after this change before considering the repair accepted.

Observed latest main checks at the audit time:
- Repository governance: success.
- CodeQL: success.
- ULMS continuous integration: failure due to the three stale catalogue assertions above.
- Typecheck and build jobs inside the failing CI run: success.

## Global ecosystem research and architecture decisions

### Higher-education platforms and extension models

Benchmark Open edX, Moodle, Sakai and Canvas for learning workflow depth, extensibility, role models, assessment, analytics and integration seams. Benchmark Frappe Education for education ERP workflows. Reuse concepts and independently licensed components only after reviewing the exact source version, license obligations, dependencies, security posture, accessibility, maintenance activity and compatibility. Do not copy entire product architectures or allow third-party modules to bypass ULMS tenant/security boundaries.

ULMS implementation decisions:
- Keep the approved React/Vite/Tailwind/PWA shell and NestJS/Fastify domain API.
- Centralize shared frontend concerns (identity/session, localization, telemetry, accessibility primitives, error/loading states) while retaining domain-owned workspaces.
- Provide governed extension manifests, versioned contracts, scoped permissions, lifecycle hooks, compatibility policy, audit and installation/upgrade controls.
- Preserve MAC as platform control plane and MAD as operational visibility plane; both consume shared authorization, audit and platform services.

### Interoperability and portable learning data

Prioritize bounded provider adapters and canonical mappings for:
- 1EdTech Edu-API for higher-education organizations, courses, enrollments and outcomes.
- LTI 1.3 / LTI Advantage for secure tool launches, role provisioning, deep linking and assignment/grade exchange.
- QTI for portable assessment items and results.
- Caliper Analytics for learning-event exchange.
- CASE for competency and academic-standard frameworks.
- Open Badges 3.0 and Comprehensive Learner Record for verifiable learner achievements.
- Common Cartridge for learning-content packaging.
- OneRoster only where K–12 exchange is relevant; it does not replace Edu-API for higher education.

Do not claim 1EdTech conformance or certification until official conformance testing and applicable certification requirements are completed.

### European higher education and digital credentials

Model Erasmus Without Paper mobility exchanges as versioned, idempotent and auditable workflows. Provide a provider-neutral EUDI Wallet integration seam, separate from ordinary OIDC sessions. For Europass European Digital Credentials, support issuer identity, credential schema/version, subject binding, proof/seal validation, expiry and status/revocation checks. Credentials complement, rather than replace, ULMS authoritative academic records.

### Privacy, security, AI governance and accessibility

- Translate GDPR principles into concrete purpose limitation, minimization, retention/deletion, access, subject-rights and controlled-export workflows.
- Maintain an AI-system inventory in MAC: purpose, provider/model, data classes, tenant scope, affected people, risk classification, owner, human oversight and lifecycle approvals. Gate consequential admissions, grading, progression and proctoring uses behind appropriate legal classification, human review and contest/appeal paths.
- Use WCAG 2.2 as the accessibility target. Automated scans must be supplemented by keyboard, screen-reader, focus, reflow/zoom, contrast, touch-target and real workflow testing.
- Use immutable trusted tenant context across HTTP, workers, scheduled tasks, webhooks, provider adapters and audit/outbox paths. Client-supplied tenant identifiers are never authorization evidence.

### MongoDB-native persistence and offline/device

- Prefer single-document atomicity where it models the invariant correctly; use multi-document ACID transactions for cross-document invariants and test them on replica sets.
- Require explicit transaction retry, rollback, concurrency, failover and recovery acceptance for critical academic, finance and identity paths.
- Partition IndexedDB data by tenant and user/session; use durable mutation queues, idempotency, explicit conflict policies, bounded retries and server-authoritative commit state.
- Never apply generic last-write-wins to grades, finance, identity or official records.
- Treat service workers as event-driven processes, not permanent daemons. Device/Local Bridge flows require device identity, proof-of-possession, revocation, least privilege and audit.

## Parallel execution priorities

Keep the existing in-flight work active while advancing independent foundations in parallel:

1. **Quality and CI:** repair the stale 64/27 assertions, then eliminate any remaining test/build/security failures and add a guard that derives status totals from the canonical module data or enforces a single synchronized constant.
2. **Whole-project frontend:** reconcile all 91 modules against live route/workspace coverage; replace placeholder panels with authenticated, API-backed workflows; prioritize finance, records/transcripts, timetable, library, communications, people, developer, integration and operations surfaces.
3. **Platform/security:** tenant lifecycle and configuration registry; complete RBAC/ABAC route coverage; privileged grant lifecycle; MFA enrollment/recovery; shared audit writer and secrets provider integration.
4. **Academic and learning:** close lifecycle gaps in admissions, enrollment, curriculum, timetable, assessment, grade moderation, results release, attendance, assignments and discussions.
5. **Finance:** complete fees, ledger posting, payment ingestion, refunds, scholarships/waivers, maker-checker approval, reconciliation persistence and audit.
6. **MAC/MAD:** finish tenant/configuration/security/integration/environment control and connect authoritative operational metrics, resource usage, financial indicators, alerts and onboarding lifecycle.
7. **Interoperability and developer ecosystem:** implement provider adapters, webhooks, event delivery, Edu-API/LTI/QTI/Caliper/CASE/credentials, API credential lifecycle, SDK compatibility and extension registry.
8. **Offline/device and operations:** durable sync/conflict resolution, device registration/revocation, background job lifecycle, observability, incident response, backup/restore and disaster recovery.
9. **Repository reconciliation:** maintain path-level disposition between both repositories; preserve original-only evidence; update the original only after authorized write access is restored.

## Primary research sources

- 1EdTech standards portal: https://standards.1edtech.org/
- 1EdTech Edu-API: https://www.1edtech.org/standards/edu-api
- 1EdTech LTI: https://www.1edtech.org/standards/lti
- 1EdTech Open Badges 3.0: https://www.imsglobal.org/spec/ob/v3p0
- Open edX documentation: https://docs.openedx.org/
- Moodle developer documentation: https://moodledev.io/
- Sakai project: https://www.sakailms.org/
- Canvas LMS source: https://github.com/instructure/canvas-lms
- Frappe Education source: https://github.com/frappe/education
- EUDI Framework, Regulation (EU) 2024/1183: https://eur-lex.europa.eu/eli/reg/2024/1183/oj
- European Digital Credentials for Learning: https://europass.europa.eu/en/european-digital-credentials-learning
- GDPR, Regulation (EU) 2016/679: https://eur-lex.europa.eu/eli/reg/2016/679/oj
- EU AI Act, Regulation (EU) 2024/1689: https://eur-lex.europa.eu/eli/reg/2024/1689/oj
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/
- MongoDB replica sets: https://www.mongodb.com/docs/manual/replication/
- MDN Service Worker API: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API

## Change record

This checkpoint is accompanied by a narrow CI repair: stale test expectations are corrected from 63/28 to the canonical 64/27. No module is promoted to complete. Acceptance remains contingent on exact-head CI and the relevant end-to-end evidence.


## Live follow-up — 22 December 2026, 10:20 UTC+03:00

### Current mainline recheck

- Current main tree: **1,103 recursive tree entries** (the earlier 1,102 count in this document is superseded).
- Current original repository tree: **522 recursive entries**, based on the latest repository parity snapshot. The original account is connected with read access; this audit did not write to it.
- Canonical mainline register remains **91 modules / 64 In progress / 27 Planned / 0 fully implemented and verified**.
- Mainline head: `5ff17b8c8d6e4e78559ad2de5e0fa40663a514f2`, commit `fix(ci): align module catalogue assertions with canonical 64/27 baseline (#929)`.

### CI repair outcome

The stale catalogue assertions identified above were corrected by PR #929 and merged to main. Exact-head checks observed on commit `5ff17b8c8d6e4e78559ad2de5e0fa40663a514f2`:

- ULMS continuous integration: **success** (run 50998786210). Frozen-lockfile dependency installation, three-member MongoDB replica-set startup, authenticated worker-role MongoDB startup, TypeScript typecheck, workspace build and test step completed successfully.
- Repository governance: **success** (run 50998786211).
- CodeQL: **in progress at the time of this follow-up** (run 50998786232); do not report it as passed until its conclusion is successful.

The previous CI failure is therefore repaired on the new mainline head. The repair changed stale test expectations only; module scope and completion statuses are unchanged.

### Parallel delivery inventory and guardrails

The live open-PR inventory contains multiple draft delivery branches covering tenant lifecycle, platform configuration, feature flags, regional settings, announcements, student/staff profiles, academic progression, grades/transcripts, finance, library, offline synchronization, analytics, developer credentials, MAC/MAD and operations. These branches represent active or proposed slices, not merged mainline functionality. Several are stacked on other feature branches rather than directly on main.

Do not merge draft PRs or treat a green build on a feature branch as mainline acceptance. Before promotion, each branch needs:
1. dependency/base-branch review and rebase or controlled port to current main;
2. full diff review for tenant isolation, permission checks, audit/outbox and data invariants;
3. exact-head CI, CodeQL, dependency review and governance checks;
4. relevant replica-set and HTTP/browser acceptance tests;
5. synchronized module catalogue, frontend traceability and documentation.

### Research-source refresh

The current external standards review confirms:
- 1EdTech's standards portfolio includes higher-education Edu-API, LTI, QTI, Caliper, CASE, CLR, Open Badges and Common Cartridge; use standards adapters with canonical ULMS mappings, and do not claim conformance without the applicable certification process.
- Open Badges 3.0 has a final specification document dated 29 June 2026; credential issuance and verification should be designed as a trust/status-aware integration, not as ordinary profile metadata.
- WCAG 2.2 remains the W3C accessibility recommendation and was approved as ISO/IEC 40500:2025; use it as the engineering target with automated and manual workflow testing.
- Open edX's documented platform combines a core platform, independently deployed applications and React micro-frontends; Moodle's documented extension model emphasizes plugins with stable component APIs and shared permission/configuration/upgrade behavior. Reuse these as architectural patterns, not as a reason to replace the approved ULMS architecture.

Primary source references:
- https://standards.1edtech.org/
- https://www.imsglobal.org/spec/ob/v3p0
- https://www.w3.org/TR/wcag/
- https://www.w3.org/press-releases/2025/wcag22-iso-pas/
- https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- https://docs.moodle.org/dev/Moodle_architecture

### Next execution order

1. Preserve and continue the existing feature branches; resolve stacked dependency chains before promotion.
2. Keep the whole-project frontend ahead of backend parity only where API contracts and real data are available; show explicit pending states rather than fabricated completion.
3. Advance independent module slices in parallel: Library, Finance, Records/Transcripts, Communications, People, Developer ecosystem, Integrations, Offline/Device, and Operations.
4. Close cross-cutting acceptance gaps: tenant-bound worker/webhook context, production identity/MFA lifecycle, shared audit writer, durable outbox delivery, replica-set failure/recovery, backup/restore and MAD telemetry.
5. Reconcile original-only implementation evidence file by file; do not overwrite or claim write synchronization to the read-only original repository.

**Status rule:** no module is promoted to fully implemented or verified by this follow-up. The canonical total remains 91 / 64 / 27 / 0.


## Repository parity correction — live recursive comparison

A fresh recursive comparison of both current `main` trees supersedes the earlier parity snapshot:

| Measure | developulms/ulms | helloinnovators4/ulms |
|---|---:|---:|
| Recursive paths | 1,103 | 522 |
| Shared exact paths | 105 | 105 |
| Repository-only paths | 998 | 417 |

These are path-name intersections only. They do not prove content equivalence for shared paths or indicate which unique files should be ported. The original-only inventory includes a substantial legacy `DOCS/` archive, phase records, architecture and security documentation; the primary-only inventory includes current workspace code, frontend tests, current docs and repository governance. Preserve both sets pending semantic/content comparison and disposition.

**Access correction:** the authenticated GitHub API repository response for `helloinnovators4/ulms` currently reports admin/push permissions for its connected account. This supersedes the earlier read-only statement in the prior checkpoint. No write was made to the original repository in this audit; the writable primary delivery target remains `developulms/ulms` until a deliberate mirror/reconciliation change is separately reviewed.

**Do not interpret 105 shared paths as parity.** Next parity work must compare blob contents for shared paths, classify renamed equivalents, and map each original-only implementation/document to a current primary path or an explicit retained/archive/deferred disposition.
