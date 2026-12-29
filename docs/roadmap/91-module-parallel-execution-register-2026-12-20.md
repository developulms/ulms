# ULMS 91-module parallel execution register — 2026-12-20

**Programme scope:** 91 atomic modules across 16 workstreams.
**Original kickoff baseline:** 12 In progress / 79 Planned.
**Current delivery-branch snapshot:** 34 In progress / 57 Planned / 0 fully implemented and verified.
**Source of truth:** `docs/ULMS-91-Module-Catalog.md`; this register is a scheduling view only.

## Parallel execution rules

- Continue every module already marked In progress; never pause it to start a planned module.
- Advance all Planned modules in dependency-aware parallel waves. A wave is not a rigid waterfall: independent modules may proceed concurrently, and a module may start when all listed prerequisites are accepted or have a stable contract approved by the owning workstream.
- Shared foundations (tenant context, identity, authorization, audit, MongoDB Native persistence, outbox, API contracts and frontend shell) are built once and reused.
- Each module needs its own owner, branch/PR, vertical-slice acceptance evidence and exact-head CI before status promotion.
- Do not mark a module complete for a screen, route, scaffold, mock, fixture, or documentation alone.
- Keep MAC, MAD and PWA/device work active alongside their prerequisites; do not defer them to the end.

## Active modules retained

| Module ID | Workstream | Module | Status |
|---|---|---|---|
| PLT-001 | Platform and tenant foundations | Tenant context and isolation | In progress |
| PLT-002 | Platform and tenant foundations | Tenant provisioning and lifecycle | In progress |
| PLT-003 | Platform and tenant foundations | Platform configuration registry | In progress |
| PLT-004 | Platform and tenant foundations | Feature flags and policy controls | In progress |
| PLT-006 | Platform and tenant foundations | Localization and regional settings | In progress |
| IAM-001 | Identity and access management | Authentication and session lifecycle | In progress |
| MAC-001 | Master Admin Console | Tenant administration console | In progress |
| PLT-005 | Platform and tenant foundations | Institutional organization hierarchy | In progress |
| IAM-003 | Identity and access management | Role-based access control (RBAC) | In progress |
| IAM-004 | Identity and access management | Attribute-based access control (ABAC) | In progress |
| ACA-001 | Academic administration | Academic calendar and term management | In progress |
| ACA-002 | Academic administration | Faculty, school and department management | In progress |
| ACA-003 | Academic administration | Program and curriculum management | In progress |
| ACA-004 | Academic administration | Course catalog management | In progress |
| ACA-005 | Academic administration | Class, cohort and section management | In progress |
| ACA-006 | Academic administration | Student admission and enrollment | In progress |
| LRN-001 | Learning operations | Course learning workspace | In progress |
| LRN-002 | Learning operations | Learning content management | In progress |
| LRN-003 | Learning operations | Learning activities and resources | In progress |
| LRN-004 | Learning operations | Assignment creation and submission | In progress |
| LRN-005 | Learning operations | Assessment and examination management | In progress |
| LRN-006 | Learning operations | Learning gradebook | In progress |
| COM-001 | Communication and notices | Notice and announcement publishing | In progress |
| COM-002 | Communication and notices | Audience targeting and segmentation | In progress |
| COM-003 | Communication and notices | Notification delivery orchestration | In progress |
| COM-004 | Communication and notices | Communication templates | In progress |
| COM-005 | Communication and notices | User communication preferences | In progress |
| INT-003 | Integration and orchestration | Durable event and transactional outbox | In progress |
| IAM-007 | Identity and access management | Security and administrative audit trail | In progress |
| OFF-001 | Offline and device capabilities | Progressive Web App shell and installability | In progress |
| IAM-008 | Identity and access management | Secret and credential management | In progress |
| LIB-001 | Library services | Library catalog and holdings | In progress |
| ANA-001 | Reporting, search and data insights | Institutional reporting framework | In progress |
| OPS-001 | Operations and reliability | Background worker and job orchestration | In progress |

## LRN-001 — Course learning workspace (active increment)

- Branch: `feature/lrn-001-course-learning-workspace` (child of the LIB-001 parallel delivery branch).
- Frontend now loads `GET /academic/course-offerings?status=active&limit=100`, validates the response contract and rejects mixed-tenant result sets before presenting offerings to instructors.
- Instructor assignment creation and review use a selected active offering instead of requiring a manually copied identifier when the offering list is available. A guarded manual-ID fallback remains visible only when the listing endpoint is unavailable or unauthorized; the learning API still enforces active tenant offering and permissions.
- Tenant changes and session expiry invalidate pending offering requests and clear tenant-scoped offering/assignment state.
- Student assignment/submission workflows remain connected to the existing server-verified student identity and enrollment checks.
- Added focused tests for response validation, active-only filtering, mixed-tenant rejection and offering labels. Exact-head CI, role-specific course home/roster, replica-set and browser acceptance remain outstanding; LRN-001 is In progress, not complete.

## LRN-002 — Learning content management (active increment)

- Branch: `feature/lrn-002-versioned-learning-content`, started in parallel from the active learning delivery chain.
- Added tenant-scoped content item and version repositories for document, link, video and file metadata, with bounded plain-text content and HTTPS-only external resource URLs.
- Added create, list, revision-history, revise, publish and archive APIs with separate read/manage/publish permissions, active course-offering checks, creator ownership enforcement, strict input validation and optimistic concurrency.
- Content revisions are immutable version records. Superseded drafts are retained; only the latest draft is publishable. The previously published version remains visible until a new version is published. Archive retains history.
- Added transactional outbox events for content creation, version creation, publication and archival.
- Added strict MongoDB Native validators, tenant/offering and tenant/content/version indexes, and registered migration 0060. Existing collections with non-matching validators are not silently modified.
- Added a responsive Teaching & Learning content workspace with verified active offering selection, draft authoring, content-type and HTTPS URL controls, revision history, publication and archive actions. No synthetic content is displayed.
- Added focused validation, API/module/migration wiring and frontend navigation tests.
- Remaining: learner-facing content delivery and access windows, provider-backed file storage and malware scanning, activity/completion linkage, cross-tenant replica-set HTTP acceptance, authenticated browser E2E and full content access-policy administration. LRN-002 remains In Progress, not complete.

## LRN-006 — Learning gradebook (active increment)

- Branch: `feature/lrn-006-learning-gradebook`, advancing in parallel with the existing learning, library and communications branches.
- Added tenant-scoped assignment grading schemes with a fixed maximum-points value and pass-percentage threshold. A scheme can be created once; its scoring basis cannot silently change after grades have been recorded.
- Added gradebook read, scheme setup and submission grading APIs with dedicated permissions, assignment-creator ownership enforcement, strict score bounds, canonical optimistic concurrency on the submission and duplicate-grade conflict handling.
- Grading accepts final submitted or instructor-reviewed work, rejects drafts and returned submissions, computes a rounded percentage and pass/not-pass outcome, and stores an immutable grade record.
- Added strict MongoDB Native validators, tenant/assignment and tenant/submission unique indexes, outcome/history indexes and registered migration 0059. Grade and scheme events use the transactional outbox.
- Added a responsive Teaching & Learning workspace: verified active offering and assignment selectors, scheme setup, submission review, grade entry and aggregate submission/graded/awaiting/average summaries. It displays no synthetic records.
- Added focused service, validation, migration/module wiring and frontend navigation tests.
- Remaining: student-facing grade visibility, delegated marker/moderator workflows, corrections/appeals, rubric-level criteria, cross-course aggregation, live replica-set and cross-tenant acceptance, exact-head CI and authenticated browser tests. LRN-006 remains In Progress, not complete.

## LIB-001 — Library catalog and holdings (frontend increment)

- Branch: `feature/lib-001-catalog-workspace`, extending the active library API increment while retaining the LRN-001 and COM-002 parallel branches.
- Added a responsive, tenant-keyed library catalog workspace and mounted it directly in the existing Library navigation.
- Workspace loads only authenticated tenant catalog records, supports bounded title/accession/creator/subject search and material-type filtering, and provides a validated create form for accession, title, creators, material type, ISBN, subjects and publication year.
- The UI validates API response shape, reports permission/service failures, shows explicit empty/loading states, and never inserts sample records.
- API validation now requires at least one creator; physical copy inventory, circulation, cursor pagination, live replica-set and browser acceptance remain outstanding. LIB-001 remains In Progress.

## COM-002 — Audience targeting and segmentation (active increment)

- Branch: `feature/com-002-audience-segmentation`, based on the active LRN-001 parallel branch.
- Added tenant-owned notice audience policies with explicit role-code, cohort-ID and user-ID selectors, bounded and duplicate-free identifiers, and explicit `any`/`all` match semantics.
- Policies are readable and replaceable only while the associated notice is a draft; replacement uses optimistic concurrency. Empty selectors (implicit tenant-wide broadcast), unknown fields, malformed IDs and stale versions are rejected.
- Added a strict MongoDB Native validator, tenant/notice unique index and selector indexes in migration 0057; migration is registered after notice migration 0055 and library migration 0056.
- Audience create/update events are appended to the transactional outbox without disclosing recipient IDs in event payloads. The tenant-scoped repository enforces the active tenant boundary.
- Added focused validation and service tests for explicit targeting, broad-target rejection, duplicate/malformed/oversized selectors, concurrency, lifecycle and authorization. The existing communications notice workspace now exposes a permissioned audience editor with role, cohort and individual-user selectors, any/all match mode, saved-policy loading, optimistic replacement and explicit messaging that delivery enforcement is not yet active.
- Remaining: resolve current memberships, role assignments and cohort enrollments into actual recipients; enforce audience policy during delivery; add recipient preview; live replica-set, cross-tenant delivery and browser acceptance. COM-002 is In Progress, not complete.

## COM-004 — Communication templates (active increment)

- Branch: `feature/com-004-template-versioning`, extending the parallel communications and frontend branches.
- Added tenant-scoped template identity and immutable version records with locale, code, name, subject, body, declared variables, draft/published state and current published-version pointer.
- Added strict MongoDB Native validators, tenant/code/locale uniqueness, tenant/template/version uniqueness and history indexes in migration 0058.
- Protected APIs create templates with draft version 1, list templates and version history, append new drafts using optimistic concurrency, and publish a draft version with a transactional outbox event. Published versions are not edited in place.
- Validation rejects malformed locales/codes, undeclared or malformed placeholders, duplicate variables, unsupported fields and stale version writes.
- Added a dedicated responsive frontend workspace with template creation, version history and publication controls, mounted in University Services navigation.
- Added service, validation and API/migration/frontend wiring tests. Remaining: integrate published templates into notice composition and dispatch, safe variable rendering/escaping policy, broader localization and live replica-set/browser acceptance. COM-004 is In Progress, not complete.

## LRN-003 — Learning activities and resources (active increment)

- Branch: `feature/lrn-003-learning-activities`, based on the active LRN-002 learning-content branch so the content/assignment references use the same stable contracts.
- Added tenant-scoped activity creation, bounded offering lists, draft/publish/archive lifecycle, active learner membership and identity-link verification, active-enrollment checks, availability windows, acknowledgement completion, assignment-submission completion projection, unique learner completion records and transactional outbox events.
- Added strict MongoDB validators and tenant-scoped indexes in migration `0061`, registered in the migration chain, plus a responsive instructor/learner workspace in the application navigation.
- Remaining: student replica-set cross-tenant acceptance, authenticated browser E2E, content-specific access windows, analytics/progress rollups and accessibility review. LRN-003 remains In Progress, not complete.

## ANA-001 — Institutional reporting framework (active increment)

- Branch: `feature/ana-001-institutional-reporting`, opened in parallel from the active learning delivery chain; dependencies PLT-001 and IAM-004 remain In Progress with stable tenant/ABAC contracts.
- Added tenant-scoped operational resource summaries and active-enrollment counts by course offering, protected by `analytics.report.read`, the tenant-owned MongoDB collection boundary and bounded aggregation pipelines.
- Added the responsive reporting workspace, report validation, focused service tests and API/frontend wiring tests.
- Remaining: report definitions/metadata, date-range filters, CSV/PDF exports, scheduled delivery, live replica-set tenant-isolation acceptance and browser E2E. ANA-001 remains In Progress, not complete.

## OPS-001 — Background worker and job orchestration (active increment)

- Branch: `feature/ops-001-durable-job-orchestration`, stacked after the active ANA-001 reporting branch to keep shared catalogue and roadmap changes consistent while implementation remains parallel.
- Added a continuously running outbox worker daemon that dispatches bounded batches, idles with bounded polling, retries transient failures with capped exponential backoff and exits after a configurable consecutive-failure threshold.
- The daemon reads a short-lived signed system-worker credential from an absolute secret-manager file on every batch, rejects symlinks, non-regular files, group/world-readable permissions and oversized credentials, and supports rotation without restarting the process.
- Added bounded operational controls, graceful SIGTERM/SIGINT cancellation, Nest/database cleanup, structured redacted lifecycle output and focused daemon tests.
- Reuses the existing MongoDB transactional outbox, lease recovery, retry/dead-letter transitions, dedicated system-worker/agent-worker MongoDB identities and append-only worker audit. No second queue or duplicated outbox was introduced.
- Remaining: production signed tenant-job producer/consumer adapter establishing verified TenantContext through the existing envelope primitive, cancellation/replay/idempotency controls, queue-level metrics/alerts, replica-set acceptance and authenticated deployment verification. OPS-001 remains In Progress, not complete.

## Planned module dependency waves

Dependencies are copied from the canonical module catalogue. Modules within each wave can proceed in parallel subject to shared-service contracts and code ownership.

### Wave 1 — 4 modules

| Module ID | Workstream | Planned module | Prerequisites | Acceptance gate |
|---|---|---|---|---|




| LRN-006 | Learning operations | Learning gradebook | LRN-004, LRN-005 | Assessment outcomes are aggregated using documented grading rules. |


| OPS-004 | Operations and reliability | Backup and restore operations | PLT-001 | Backups are protected and restore procedures are regularly tested. |

| ANA-004 | Reporting, search and data insights | Cross-domain search and discovery | IAM-004, PLT-001 | Search results respect tenant boundaries and record-level permissions. |

### Wave 2 — 9 modules

| Module ID | Workstream | Planned module | Prerequisites | Acceptance gate |
|---|---|---|---|---|

| IAM-002 | Identity and access management | Multi-factor authentication | IAM-001 | MFA enrollment, challenge, recovery and privileged-user enforcement work. |
| IAM-006 | Identity and access management | User lifecycle and identity provisioning | IAM-001, PLT-001 | Invitations, activation, suspension, deactivation and identity linking are controlled. |
| LRN-002 | Learning operations | Learning content management | LRN-001 | Versioned learning materials support access rules and lifecycle management. |

| LRN-008 | Learning operations | Course discussions and collaboration | LRN-001, COM-003 | Course conversations are permission-scoped, moderated and auditable. |
| REC-001 | Grades and academic records | Grade entry | LRN-006, IAM-003 | Authorized staff enter grades with validation, attribution and change history. |
| FIN-001 | Finance and payments | Fee structure and pricing rules | ACA-003, PLT-006 | Fee schedules are versioned by program, cohort, term and applicable conditions. |
| LIB-002 | Library services | Digital library resources | LIB-001, IAM-003 | Licensed digital content is discoverable and access-controlled. |
| ANA-003 | Reporting, search and data insights | Secure export and scheduled report delivery | ANA-001, COM-003 | Exports are authorized, logged, scoped and securely delivered. |

### Wave 3 — 7 modules

| Module ID | Workstream | Planned module | Prerequisites | Acceptance gate |
|---|---|---|---|---|

| IAM-005 | Identity and access management | Privileged access management | IAM-002, IAM-003, IAM-004 | Sensitive platform actions require elevated authorization, MFA and audit evidence. |
| REC-002 | Grades and academic records | Grade review and approval | REC-001, IAM-004 | Configurable review/approval gates prevent unauthorized grade release. |
| PPL-001 | Student, staff and faculty | Student profile management | IAM-006, PLT-001 | Student identity and profile data are validated, tenant-scoped and permissioned. |
| PPL-002 | Student, staff and faculty | Staff and faculty profiles | IAM-006, PLT-001 | Staff/faculty records, affiliations and status are maintained securely. |
| INT-001 | Integration and orchestration | Provider adapter framework | PLT-003 | External providers are integrated through versioned, replaceable adapter contracts. |

| OPS-002 | Operations and reliability | Centralized logs, metrics and traces | PLT-003 | Services emit correlated, privacy-safe operational telemetry. |
| OPS-005 | Operations and reliability | Deployment and environment configuration | PLT-003 | Environment configuration is reproducible, secret references are externally managed, and approved versioned changes synchronize to Vercel Development, Preview and Production with deployment verification and rollback. |

### Wave 4 — 19 modules

| Module ID | Workstream | Planned module | Prerequisites | Acceptance gate |
|---|---|---|---|---|
| REC-003 | Grades and academic records | Results publication | REC-002 | Approved results are released to intended learners with publication audit. |
| PPL-003 | Student, staff and faculty | Academic responsibilities | PPL-002, ACA-002 | Teaching, supervision and academic responsibilities have effective dates and ownership. |
| PPL-004 | Student, staff and faculty | Staff assignments and availability | PPL-002 | Work assignments and availability are recorded with conflict validation. |
| PPL-005 | Student, staff and faculty | People documents and credentials | PPL-001, PPL-002 | Documents have access controls, metadata, retention and audit history. |
| FIN-002 | Finance and payments | Student billing and account ledger | FIN-001, PPL-001 | Charges and balances reconcile to student accounts with traceable adjustments. |
| LIB-003 | Library services | Circulation and loan management | LIB-001, PPL-001 | Check-out, return, renewal and loan rules update item availability correctly. |

| MAC-002 | Master Admin Console | Platform configuration console | PLT-003, IAM-005 | Platform configuration changes are validated, permissioned, versioned and synchronized to approved Vercel deployment environments with verification and audit. |
| MAC-003 | Master Admin Console | Security policy administration | IAM-003, IAM-004, IAM-005 | Privileged security policies can be managed with approval and audit controls. |
| MAC-004 | Master Admin Console | Integration and infrastructure administration | INT-001, IAM-005 | Provider and hosting controls are safely managed and observable. |
| MAC-005 | Master Admin Console | Demo-data lifecycle management | PLT-001, IAM-005 | Synthetic demo data can be enabled/disabled, hidden/unhidden and removed; production seeding is prohibited. |
| MAD-002 | Master Admin Dashboard | Tenant activity and onboarding visibility | PLT-002, INT-003 | Provisioning progress and tenant activity are timely and attributable. |
| MAD-003 | Master Admin Dashboard | Service performance and reliability metrics | OPS-002 | Latency, errors and availability are measured with defined thresholds. |
| INT-002 | Integration and orchestration | Webhook intake and verification | INT-001 | Inbound webhooks are authenticated, validated, deduplicated and replay-safe. |
| INT-005 | Integration and orchestration | Hosting and infrastructure orchestration | PLT-003, IAM-005 | Provisioning actions are scoped, auditable, retry-safe and observable. |
| DEV-001 | Developer ecosystem | Developer API gateway and contracts | IAM-003, INT-001 | Versioned APIs expose documented, authorized and rate-controlled contracts. |
| OFF-002 | Offline and device capabilities | IndexedDB local persistence | OFF-001, IAM-001 | Only approved data is cached locally with tenant/user isolation. |
| OFF-005 | Offline and device capabilities | ULMS Device SDK and device registration | IAM-005, OFF-001 | Supported devices register, authenticate and operate within device policy. |
| OPS-003 | Operations and reliability | Health checks and alert management | OPS-002 | Readiness/liveness and actionable alerts reflect actual dependencies. |
| OPS-006 | Operations and reliability | Incident response and disaster recovery | OPS-002, OPS-004 | Incident roles, recovery objectives and tested restoration procedures exist. |

### Wave 5 — 12 modules

| Module ID | Workstream | Planned module | Prerequisites | Acceptance gate |
|---|---|---|---|---|
| ACA-008 | Academic administration | Timetable and room scheduling | ACA-005, PPL-004 | Schedules validate staff, cohort, room and time conflicts. |
| LRN-007 | Learning operations | Class attendance management | ACA-005, PPL-004 | Attendance is recorded, corrected and reported with role-based access. |
| REC-004 | Grades and academic records | Academic record management | ACA-006, REC-003 | Student academic history is complete, versioned and access-controlled. |
| FIN-005 | Finance and payments | Scholarships, sponsorships and waivers | FIN-002, IAM-004 | Awards and waivers follow eligibility, approval and audit rules. |
| LIB-004 | Library services | Reservations and holds | LIB-001, LIB-003 | Eligible users can place, queue and cancel holds consistently. |
| LIB-005 | Library services | Library fines and charges | LIB-003, FIN-002 | Overdue charges follow policy and reconcile to financial accounts. |
| MAD-001 | Master Admin Dashboard | Platform and service health overview | OPS-002, OPS-003 | Dashboard presents authoritative health state and operational status. |
| MAD-004 | Master Admin Dashboard | Resource utilization and capacity view | OPS-002, OPS-003 | Resource consumption and capacity trends are traceable to source metrics. |
| INT-004 | Integration and orchestration | Payment orchestration | INT-001, INT-002 | Payment workflows handle initiation, callbacks, retries, reconciliation and failures. |
| DEV-002 | Developer ecosystem | API credentials, scopes and quotas | IAM-005, DEV-001 | Credentials are scoped, revocable, rotated and usage-limited. |
| DEV-003 | Developer ecosystem | ULMS SDK distribution and compatibility | DEV-001 | Supported SDKs expose stable typed contracts and compatibility guidance. |
| OFF-003 | Offline and device capabilities | Durable offline synchronization engine | OFF-002, INT-003 | Queued changes synchronize reliably with retry and observability. |

### Wave 6 — 6 modules

| Module ID | Workstream | Planned module | Prerequisites | Acceptance gate |
|---|---|---|---|---|
| ACA-007 | Academic administration | Academic progression and standing | ACA-006, REC-004 | Progression rules calculate standing and flag exceptions with traceable decisions. |
| REC-005 | Grades and academic records | Academic transcript management | REC-004 | Official transcripts are generated from verified records with integrity controls. |
| FIN-003 | Finance and payments | Payment processing | FIN-002, INT-001, INT-004 | Payments use provider adapters, idempotency, secure status handling and reconciliation. |
| DEV-004 | Developer ecosystem | Extension registry and lifecycle | DEV-001, DEV-003 | Extensions are registered, permission-scoped, versioned and governed. |
| OFF-004 | Offline and device capabilities | Synchronization conflict resolution | OFF-003 | Conflicts follow explicit domain policies and preserve audit history. |
| ANA-002 | Reporting, search and data insights | Operational and academic analytics | ANA-001, MAD-001 | Metrics are reproducible, time-bounded and traceable to source data. |

### Wave 7 — 2 modules

| Module ID | Workstream | Planned module | Prerequisites | Acceptance gate |
|---|---|---|---|---|
| FIN-004 | Finance and payments | Receipts and payment confirmations | FIN-003 | Receipts are issued only for verified transactions and are auditable. |
| FIN-006 | Finance and payments | Refunds and financial adjustments | FIN-002, FIN-003 | Refunds/adjustments require authorization, reason codes and ledger consistency. |

### Wave 8 — 1 modules

| Module ID | Workstream | Planned module | Prerequisites | Acceptance gate |
|---|---|---|---|---|
| FIN-007 | Finance and payments | Finance reconciliation and reporting | FIN-002, FIN-003, FIN-006 | Institutional totals reconcile against payment-provider and ledger records. |

### Wave 9 — 1 modules

| Module ID | Workstream | Planned module | Prerequisites | Acceptance gate |
|---|---|---|---|---|
| MAD-005 | Master Admin Dashboard | Financial metrics and operational alerts | FIN-007, OPS-002 | Authorized operational and financial indicators surface actionable alerts. |

## Scheduling integrity

- Planned modules in source catalogue: 57.
- Planned modules scheduled in waves: 57.
- Unscheduled planned modules: 0.
- Active modules retained separately: 34.
- Fully implemented and verified modules at this snapshot: 0.

All currently planned modules are assigned to a dependency wave.

## Per-module delivery gate

A module may move from Planned to In progress only when implementation starts on a tracked branch. It may move to Complete only after all applicable gates pass:

1. Responsive React/TypeScript/Tailwind workspace and complete user journeys, including loading, empty, error, denied, retry and conflict states.
2. NestJS/Fastify API, validated DTOs, OpenAPI contract and server-side authorization.
3. MongoDB Native persistence, tenant scoping, schema validation, indexes and versioned migrations.
4. Replica-set transaction behavior and transactional outbox/inbox where applicable.
5. Cross-tenant negative tests, authorization-denial tests, concurrency/idempotency tests and browser end-to-end coverage.
6. Accessibility, operational telemetry, recovery guidance and synchronized docs.
7. Exact-head required CI/security checks passing; deployment or live acceptance evidence where applicable.

## Reporting cadence

Update the canonical catalogue and this register after each verified delivery slice. Report both the original kickoff baseline and current counts when they differ. Record repository, branch, commit SHA, PR, checks, test evidence, blockers and next dependency-ready modules.
