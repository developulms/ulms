# Whole-project frontend operationalization map — 16 December 2026

## Purpose and evidence boundary

Generated from the canonical 91-module catalogue in `apps/web/src/module-catalog-data.ts` and the workstream route map in `apps/web/src/module-workspace-route.mjs`. It records navigation destination, declared status, dependencies and acceptance criteria.

**A mapped route is not an operational module.** Workstream routes may resolve to shared workspaces; many use `DomainWorkspace.tsx`, which is a governed scope/roadmap surface rather than an implemented domain transaction. The route column records navigation only. It does not certify dedicated UI, API, persistence, authorization, audit, tests or live deployment.

## Whole-frontend completion definition

A module is operational only when evidence exists for all applicable requirements:

1. Dedicated responsive workspace and complete user journeys, including loading, empty, validation, unauthorized, unavailable, conflict, retry and confirmed-success states.
2. Authenticated API operations using the canonical client and active tenant context; no fabricated production data.
3. Backend ownership, server-side RBAC/ABAC, tenant/resource isolation and privileged-worker identity where relevant.
4. MongoDB-native persistence, schema/index migration, transaction/concurrency and idempotency behavior.
5. Durable event/outbox/inbox and provider integration where asynchronous lifecycle work requires it.
6. Attributable audit evidence and privacy-safe operational telemetry.
7. Component/contract, HTTP, replica-set, authorization-denial, tenant-isolation, retry/concurrency and end-to-end tests.
8. OpenAPI, runbooks, acceptance criteria and roadmap status synchronized with implementation.
9. Authenticated live-environment acceptance across frontend, API, identity provider, workers, database and required external providers.

## Known cross-cutting blockers from the Phase 221 audit

- Global Activity now mounts `AuthenticatedActivityWorkspace` and reads the authenticated subject's bounded tenant-scoped feed from `GET /activity/me`; see the 16 December implementation evidence below. Provider-backed notifications remain separate and incomplete.
- The notification control reports that delivery is not connected; inbox state and provider-backed delivery are incomplete.
- Device workspace reports browser capabilities only; trusted-device enrollment, protected offline data, durable synchronization and conflict resolution are not implemented.
- Admissions intake/review/decision/withdrawal is API-backed. A separate authorized student-provisioning action for accepted applicants with an active student tenant membership was merged on 2026-12-16; identity-provider account creation, membership/role grants and course enrolment remain separate gates.
- Shared generic workspace routes are not proof of operational domain workflows.
- Preserve MAD's verified read-only overview and MAC's privileged-control separation; do not invent metrics or elevate frontend-only controls.

## Follow-up evidence from the 16 December repository inspection

The following implementation boundaries were checked against the active source tree after merge commit `df97a34454b9594e7c08f57f00afb87fcb0f05f7`:

- **Admissions decision event:** `AdmissionsService` records the decision and appends `admissions.application.decision.recorded` in the same MongoDB transaction. The payload includes the intake, decision, actor and reason. This is a durable event write, not student provisioning.

- **Student identity and enrolment foundations:** the active API already has the `tenant_student_identity_links` collection (migration `0037`), tenant membership checks and student self-enrolment flows in `InstitutionalResourceService`. Self-enrolment requires exactly one valid active identity link and an active tenant membership with the `student` role. These foundations mean admission provisioning must not invent an identity-provider account or grant a role itself.
- **Identity-link validator compatibility:** the new migration `0038` extends the strict `tenant_student_identity_links` validator to explicitly allow MongoDB-generated ObjectId values (and legacy string IDs) while retaining `additionalProperties: false`; it avoids rewriting historical migration `0037`. A migration test verifies ordering and validator shape.
- **Accepted-applicant provisioning (merged to `main` on 2026-12-16, commit `dd275f717f9d0614b38542cf62ddecb1147a9d70`):** `AdmissionsService.provisionAcceptedApplicationStudent` exposes a separately authorized `admissions.application.provision` operation. It verifies the accepted application and optimistic version, requires the applicant's existing active student membership and active programme, creates the tenant student registry record and active identity link in one MongoDB transaction, and appends `admissions.application.student.provisioned`. Retries detect an existing matching link and return the existing student record; ambiguous links, wrong-programme links, missing membership and concurrent membership/programme changes fail closed. The React admissions reviewer queue exposes the operation only for accepted applications and validates its response. Unit, frontend contract and replica-set migration tests are included; the commit's ULMS CI, CodeQL, Dependency Review and Repository Governance workflows completed successfully. This closes only the student-record/identity-link provisioning slice, not IdP account creation, membership/role grants or course enrolment.
- **Remaining admissions hand-off:** this operation does not create an IdP account, grant tenant membership/roles, or select/enrol courses. It is an explicit authorized step, not an automatic outbox consumer. Identity onboarding/membership provisioning and the later student-controlled course registration lifecycle still require authenticated integration and end-to-end acceptance.
- **Outbox execution:** `OutboxWorkerService` requires a verified privileged worker credential and audit permissions. `OutboxDispatcher` publishes through the configured `OutboxTransport`; the active transport is an HMAC-signed HTTPS webhook. The inspected worker path is a generic publisher and does not contain a domain consumer that creates identity-provider accounts, tenant memberships, student records or enrolments. A successful webhook publish therefore cannot be treated as a completed admission handoff.
- **Authenticated activity feed (merged to `main` on 2026-12-16, commit `17e261cefa115601ce7a11adaea86f0b52b41074`):** `AuthenticatedActivityWorkspace` is mounted in the global Activity tab and calls `GET /activity/me?limit=25` through the authenticated API client. `ActivityController` requires `activity.read`, disables caching and delegates to `ActivityService`, which requires the trusted tenant context and returns only the current subject's bounded (1–50) tenant-scoped projection, excluding event payloads and platform audit records. `OutboxWriter` inserts the minimal activity projection and outbox event in the same MongoDB transaction; the projection contains event ID/type, aggregate type/ID, subject and occurrence time, not the event payload. Migration `0039` creates or hardens the strict activity collection and indexes. Tests cover subject-context enforcement, page-size validation, projection/outbox transactional session use and migration registration/validator behavior. Repository Governance and API image workflows passed for this commit; ULMS CI and CodeQL were still running at last check. This delivers the authenticated feed foundation, not a complete activity history or all event coverage: only events emitted through this outbox writer are projected, the UI fetches the latest 25 without pagination, and authenticated browser/replica-set production acceptance remains required. Do not substitute privileged platform audit data. Do not wire ordinary users to this privileged endpoint.
- **Notifications:** the global notification control is still a disconnected-state notice. No authenticated inbox/read-state and provider delivery lifecycle was evidenced in this inspection.
- **Deployment:** `.github/workflows/deploy-vercel.yml` and `deploy-shared-hosting.yml` deploy only the static Vite frontend. Both explicitly state that authenticated OIDC, tenant API operations, workers and MongoDB are outside their smoke-test boundary. The deployment guide marks provider accounts and credentials as unconnected; no live authenticated deployment acceptance is established by CI.

### Required implementation sequence for these blockers

1. Define a versioned admission-accepted consumer contract with tenant identity, stable event ID, aggregate identity and schema version; retrieve the authoritative application under a verified system-worker tenant context rather than trusting event payload fields.
2. Implement idempotent provisioning with explicit states and retry/reconciliation: identity linking/invitation, tenant membership and role grants, student record, programme/cohort placement and enrolment. Persist each step and its failure reason; prevent duplicate identities and enrolments; emit completion/failure events and audit each transition.
3. Build a separate tenant/subject-scoped activity projection with explicit event allowlisting, retention and redaction. Authorize every read using the active authenticated principal and trusted tenant context. Do not expose platform audit records to ordinary tenant users.
4. Implement notification inbox/read-state, user preferences, audience authorization, provider dispatch, delivery receipts, retries, deduplication and dead-letter recovery. UI success must follow persisted delivery state, not an optimistic local placeholder.
5. Extend deployment orchestration beyond static assets: independently deploy and health-check API, worker runtime, MongoDB connectivity/migrations and identity-provider configuration. Then run authenticated browser/API acceptance for at least one tenant lifecycle and the admission-to-enrolment lifecycle.

These are explicit release blockers, not completed features. A worker webhook returning success is evidence of transport delivery only; a frontend shell returning HTTP 200 is evidence of static hosting only.

## Catalogue-to-frontend route traceability

| Module ID | Workstream | Module | Current route destination (navigation only) | Catalogue status | Dependencies | Acceptance criterion |
|---|---|---|---|---|---|---|
| PLT-001 | Platform and tenant foundations | Tenant context and isolation | tenant | In progress | IAM-001 | Every tenant request and async task is bound to trusted tenant context; cross-tenant negative tests pass. |
| PLT-002 | Platform and tenant foundations | Tenant provisioning and lifecycle | tenant | Planned | IAM-006 | Tenant creation, activation, suspension and retirement are authorized, audited and repeatable. |
| PLT-003 | Platform and tenant foundations | Platform configuration registry | tenant | Planned | IAM-001 | Configuration is versioned, validated, scoped and safely auditable. |
| PLT-004 | Platform and tenant foundations | Feature flags and policy controls | tenant | Planned | IAM-003 | Flags are tenant/platform scoped, permission controlled and observable. |
| PLT-005 | Platform and tenant foundations | Institutional organization hierarchy | tenant | In progress | — | Universities, campuses, faculties and departments have validated parent-child ownership. |
| PLT-006 | Platform and tenant foundations | Localization and regional settings | tenant | Planned | — | Locale, timezone, currency and academic calendar settings are applied consistently. |
| IAM-001 | Identity and access management | Authentication and session lifecycle | identityAccess | Planned | — | Secure login, logout, session expiry, revocation and recovery are tested. |
| IAM-002 | Identity and access management | Multi-factor authentication | identityAccess | Planned | IAM-001 | MFA enrollment, challenge, recovery and privileged-user enforcement work. |
| IAM-003 | Identity and access management | Role-based access control (RBAC) | identityAccess | In progress | IAM-001 | Role grants are least-privilege, scoped and enforced on APIs and UI actions. |
| IAM-004 | Identity and access management | Attribute-based access control (ABAC) | identityAccess | In progress | IAM-001, PLT-001 | Policies evaluate trusted subject, resource, action and environment attributes. |
| IAM-005 | Identity and access management | Privileged access management | identityAccess | Planned | IAM-002, IAM-003, IAM-004 | Sensitive platform actions require elevated authorization, MFA and audit evidence. |
| IAM-006 | Identity and access management | User lifecycle and identity provisioning | identityAccess | Planned | IAM-001, PLT-001 | Invitations, activation, suspension, deactivation and identity linking are controlled. |
| IAM-007 | Identity and access management | Security and administrative audit trail | identityAccess | Planned | PLT-001 | Security-relevant actions are attributable, searchable and protected from silent alteration. |
| IAM-008 | Identity and access management | Secret and credential management | identityAccess | Planned | PLT-001 | Secrets are injected from approved stores, rotated and excluded from logs/source control. |
| ACA-001 | Academic administration | Academic calendar and term management | academicAdmin | In progress | PLT-005, PLT-006 | Institutions can define, publish and version academic years, terms and dates. |
| ACA-002 | Academic administration | Faculty, school and department management | academicAdmin | Planned | PLT-005 | Academic organizational units have valid ownership, hierarchy and lifecycle. |
| ACA-003 | Academic administration | Program and curriculum management | academicAdmin | In progress | ACA-002 | Programs, curriculum versions, requirements and credit rules are maintained. |
| ACA-004 | Academic administration | Course catalog management | academicAdmin | In progress | ACA-002, ACA-003 | Courses have stable codes, descriptions, credits, prerequisites and lifecycle. |
| ACA-005 | Academic administration | Class, cohort and section management | academicAdmin | In progress | ACA-004 | Course offerings and sections are linked to term, capacity and responsible staff. |
| ACA-006 | Academic administration | Student admission and enrollment | academicAdmin | In progress | IAM-006, ACA-001, ACA-005 | Authorized students can be admitted and enrolled with eligibility checks. |
| ACA-007 | Academic administration | Academic progression and standing | academicAdmin | Planned | ACA-006, REC-004 | Progression rules calculate standing and flag exceptions with traceable decisions. |
| ACA-008 | Academic administration | Timetable and room scheduling | academicAdmin | Planned | ACA-005, PPL-004 | Schedules validate staff, cohort, room and time conflicts. |
| LRN-001 | Learning operations | Course learning workspace | learning | Planned | ACA-005, IAM-003 | Authorized learners and instructors access the correct course workspace. |
| LRN-002 | Learning operations | Learning content management | learning | Planned | LRN-001 | Versioned learning materials support access rules and lifecycle management. |
| LRN-003 | Learning operations | Learning activities and resources | learning | Planned | LRN-001 | Activities expose defined instructions, availability and completion states. |
| LRN-004 | Learning operations | Assignment creation and submission | learning | Planned | LRN-001, LRN-002 | Assignments support deadlines, submissions, resubmissions and feedback. |
| LRN-005 | Learning operations | Assessment and examination management | learning | In progress | ACA-005, LRN-001 | Assessment definitions, scheduling, attempts and integrity controls are enforced. |
| LRN-006 | Learning operations | Learning gradebook | learning | Planned | LRN-004, LRN-005 | Assessment outcomes are aggregated using documented grading rules. |
| LRN-007 | Learning operations | Class attendance management | learning | Planned | ACA-005, PPL-004 | Attendance is recorded, corrected and reported with role-based access. |
| LRN-008 | Learning operations | Course discussions and collaboration | learning | Planned | LRN-001, COM-003 | Course conversations are permission-scoped, moderated and auditable. |
| REC-001 | Grades and academic records | Grade entry | records | Planned | LRN-006, IAM-003 | Authorized staff enter grades with validation, attribution and change history. |
| REC-002 | Grades and academic records | Grade review and approval | records | Planned | REC-001, IAM-004 | Configurable review/approval gates prevent unauthorized grade release. |
| REC-003 | Grades and academic records | Results publication | records | Planned | REC-002 | Approved results are released to intended learners with publication audit. |
| REC-004 | Grades and academic records | Academic record management | records | Planned | ACA-006, REC-003 | Student academic history is complete, versioned and access-controlled. |
| REC-005 | Grades and academic records | Academic transcript management | records | Planned | REC-004 | Official transcripts are generated from verified records with integrity controls. |
| PPL-001 | Student, staff and faculty | Student profile management | students | Planned | IAM-006, PLT-001 | Student identity and profile data are validated, tenant-scoped and permissioned. |
| PPL-002 | Student, staff and faculty | Staff and faculty profiles | students | Planned | IAM-006, PLT-001 | Staff/faculty records, affiliations and status are maintained securely. |
| PPL-003 | Student, staff and faculty | Academic responsibilities | students | Planned | PPL-002, ACA-002 | Teaching, supervision and academic responsibilities have effective dates and ownership. |
| PPL-004 | Student, staff and faculty | Staff assignments and availability | students | Planned | PPL-002 | Work assignments and availability are recorded with conflict validation. |
| PPL-005 | Student, staff and faculty | People documents and credentials | students | Planned | PPL-001, PPL-002 | Documents have access controls, metadata, retention and audit history. |
| FIN-001 | Finance and payments | Fee structure and pricing rules | finance | Planned | ACA-003, PLT-006 | Fee schedules are versioned by program, cohort, term and applicable conditions. |
| FIN-002 | Finance and payments | Student billing and account ledger | finance | Planned | FIN-001, PPL-001 | Charges and balances reconcile to student accounts with traceable adjustments. |
| FIN-003 | Finance and payments | Payment processing | finance | Planned | FIN-002, INT-001, INT-004 | Payments use provider adapters, idempotency, secure status handling and reconciliation. |
| FIN-004 | Finance and payments | Receipts and payment confirmations | finance | Planned | FIN-003 | Receipts are issued only for verified transactions and are auditable. |
| FIN-005 | Finance and payments | Scholarships, sponsorships and waivers | finance | Planned | FIN-002, IAM-004 | Awards and waivers follow eligibility, approval and audit rules. |
| FIN-006 | Finance and payments | Refunds and financial adjustments | finance | Planned | FIN-002, FIN-003 | Refunds/adjustments require authorization, reason codes and ledger consistency. |
| FIN-007 | Finance and payments | Finance reconciliation and reporting | finance | Planned | FIN-002, FIN-003, FIN-006 | Institutional totals reconcile against payment-provider and ledger records. |
| LIB-001 | Library services | Library catalog and holdings | library | Planned | PLT-001 | Catalog records and physical/digital holdings are searchable and tenant-owned. |
| LIB-002 | Library services | Digital library resources | library | Planned | LIB-001, IAM-003 | Licensed digital content is discoverable and access-controlled. |
| LIB-003 | Library services | Circulation and loan management | library | Planned | LIB-001, PPL-001 | Check-out, return, renewal and loan rules update item availability correctly. |
| LIB-004 | Library services | Reservations and holds | library | Planned | LIB-001, LIB-003 | Eligible users can place, queue and cancel holds consistently. |
| LIB-005 | Library services | Library fines and charges | library | Planned | LIB-003, FIN-002 | Overdue charges follow policy and reconcile to financial accounts. |
| COM-001 | Communication and notices | Notice and announcement publishing | communications | Planned | IAM-003 | Authorized publishers create, schedule, update and withdraw notices. |
| COM-002 | Communication and notices | Audience targeting and segmentation | communications | Planned | PLT-001, IAM-004 | Messages reach only intended tenants, roles, cohorts and users. |
| COM-003 | Communication and notices | Notification delivery orchestration | communications | Planned | COM-001, INT-001 | Delivery is retry-safe, observable and supports configured channels. |
| COM-004 | Communication and notices | Communication templates | communications | Planned | COM-001 | Approved templates support localization, variables and version history. |
| COM-005 | Communication and notices | User communication preferences | communications | Planned | IAM-001 | Users can manage permitted channels and notification categories. |
| MAC-001 | Master Admin Console | Tenant administration console | mac | Planned | PLT-002, IAM-005 | Privileged operators provision and manage tenants with auditable controls. |
| MAC-002 | Master Admin Console | Platform configuration console | mac | Planned | PLT-003, IAM-005 | Platform configuration changes are validated, permissioned, versioned and synchronized to approved Vercel deployment environments with verification and audit. |
| MAC-003 | Master Admin Console | Security policy administration | mac | Planned | IAM-003, IAM-004, IAM-005 | Privileged security policies can be managed with approval and audit controls. |
| MAC-004 | Master Admin Console | Integration and infrastructure administration | mac | Planned | INT-001, IAM-005 | Provider and hosting controls are safely managed and observable. |
| MAC-005 | Master Admin Console | Demo-data lifecycle management | mac | Planned | PLT-001, IAM-005 | Synthetic demo data can be enabled/disabled, hidden/unhidden and removed; production seeding is prohibited. |
| MAD-001 | Master Admin Dashboard | Platform and service health overview | mad | Planned | OPS-002, OPS-003 | Dashboard presents authoritative health state and operational status. |
| MAD-002 | Master Admin Dashboard | Tenant activity and onboarding visibility | mad | Planned | PLT-002, INT-003 | Provisioning progress and tenant activity are timely and attributable. |
| MAD-003 | Master Admin Dashboard | Service performance and reliability metrics | mad | Planned | OPS-002 | Latency, errors and availability are measured with defined thresholds. |
| MAD-004 | Master Admin Dashboard | Resource utilization and capacity view | mad | Planned | OPS-002, OPS-003 | Resource consumption and capacity trends are traceable to source metrics. |
| MAD-005 | Master Admin Dashboard | Financial metrics and operational alerts | mad | Planned | FIN-007, OPS-002 | Authorized operational and financial indicators surface actionable alerts. |
| INT-001 | Integration and orchestration | Provider adapter framework | integrations | Planned | PLT-003 | External providers are integrated through versioned, replaceable adapter contracts. |
| INT-002 | Integration and orchestration | Webhook intake and verification | integrations | Planned | INT-001 | Inbound webhooks are authenticated, validated, deduplicated and replay-safe. |
| INT-003 | Integration and orchestration | Durable event and transactional outbox | integrations | In progress | PLT-001 | Committed business changes publish durable events with idempotent consumers. |
| INT-004 | Integration and orchestration | Payment orchestration | integrations | Planned | INT-001, INT-002 | Payment workflows handle initiation, callbacks, retries, reconciliation and failures. |
| INT-005 | Integration and orchestration | Hosting and infrastructure orchestration | integrations | Planned | PLT-003, IAM-005 | Provisioning actions are scoped, auditable, retry-safe and observable. |
| DEV-001 | Developer ecosystem | Developer API gateway and contracts | developer | Planned | IAM-003, INT-001 | Versioned APIs expose documented, authorized and rate-controlled contracts. |
| DEV-002 | Developer ecosystem | API credentials, scopes and quotas | developer | Planned | IAM-005, DEV-001 | Credentials are scoped, revocable, rotated and usage-limited. |
| DEV-003 | Developer ecosystem | ULMS SDK distribution and compatibility | developer | Planned | DEV-001 | Supported SDKs expose stable typed contracts and compatibility guidance. |
| DEV-004 | Developer ecosystem | Extension registry and lifecycle | developer | Planned | DEV-001, DEV-003 | Extensions are registered, permission-scoped, versioned and governed. |
| OFF-001 | Offline and device capabilities | Progressive Web App shell and installability | devices | Planned | PLT-003 | Application shell supports installable responsive web experience. |
| OFF-002 | Offline and device capabilities | IndexedDB local persistence | devices | Planned | OFF-001, IAM-001 | Only approved data is cached locally with tenant/user isolation. |
| OFF-003 | Offline and device capabilities | Durable offline synchronization engine | devices | Planned | OFF-002, INT-003 | Queued changes synchronize reliably with retry and observability. |
| OFF-004 | Offline and device capabilities | Synchronization conflict resolution | devices | Planned | OFF-003 | Conflicts follow explicit domain policies and preserve audit history. |
| OFF-005 | Offline and device capabilities | ULMS Device SDK and device registration | devices | Planned | IAM-005, OFF-001 | Supported devices register, authenticate and operate within device policy. |
| OPS-001 | Operations and reliability | Background worker and job orchestration | platformOperations | Planned | INT-003 | Jobs are durable, retry-safe, observable and tenant-context aware. |
| OPS-002 | Operations and reliability | Centralized logs, metrics and traces | platformOperations | Planned | PLT-003 | Services emit correlated, privacy-safe operational telemetry. |
| OPS-003 | Operations and reliability | Health checks and alert management | platformOperations | Planned | OPS-002 | Readiness/liveness and actionable alerts reflect actual dependencies. |
| OPS-004 | Operations and reliability | Backup and restore operations | platformOperations | Planned | PLT-001 | Backups are protected and restore procedures are regularly tested. |
| OPS-005 | Operations and reliability | Deployment and environment configuration | platformOperations | Planned | PLT-003 | Environment configuration is reproducible, secret references are externally managed, and approved versioned changes synchronize to Vercel Development, Preview and Production with deployment verification and rollback. |
| OPS-006 | Operations and reliability | Incident response and disaster recovery | platformOperations | Planned | OPS-002, OPS-004 | Incident roles, recovery objectives and tested restoration procedures exist. |
| ANA-001 | Reporting, search and data insights | Institutional reporting framework | reporting | Planned | PLT-001, IAM-004 | Reports enforce tenant and role scope and expose documented definitions. |
| ANA-002 | Reporting, search and data insights | Operational and academic analytics | reporting | Planned | ANA-001, MAD-001 | Metrics are reproducible, time-bounded and traceable to source data. |
| ANA-003 | Reporting, search and data insights | Secure export and scheduled report delivery | reporting | Planned | ANA-001, COM-003 | Exports are authorized, logged, scoped and securely delivered. |
| ANA-004 | Reporting, search and data insights | Cross-domain search and discovery | reporting | Planned | IAM-004, PLT-001 | Search results respect tenant boundaries and record-level permissions. |

## Execution order

1. Complete admissions acceptance-to-identity onboarding and tenant membership, retain the new idempotent student-record/identity-link operation, and verify subsequent student-controlled academic enrolment as one auditable lifecycle.
2. Implement authenticated subject/tenant Activity projection and notification inbox/dispatch lifecycles.
3. Implement trusted-device enrollment, revocation and policy-governed offline synchronization before caching protected academic data.
4. Replace generic workspace shells with dedicated vertical slices in dependency order, retaining the existing ULMS responsive multi-card, multi-tabbed design.
5. Wire catalogue domains into the API composition root only after each domain has authorization, persistence, audit, migration and tests.
6. Reconcile each module against executable evidence; do not change catalogue status based on route presence.
7. Complete authenticated production acceptance and record exact deployment commit, environment, test evidence and rollback reference.

## Evidence updates

For each module, add links to the dedicated workspace, API controller/service, OpenAPI operation, migration, authorization policy, tests and runbook. Keep status distinctions explicit: `navigation mapped`, `workspace scaffold`, `API connected`, `integration tested`, `live accepted`. Only the last state satisfies the live ecosystem completion target.


## Runtime inventory cross-check (2026-12-16)

A recursive repository-tree inspection was compared with the frontend route map. This is a source-tree inventory, not a runtime deployment test.

### API domains currently present in the source tree

- Academic calendars, organizations, terms, course offerings, curriculum, gradebook, institutional resources and student enrolment.
- Admissions.
- Authentication and authorization.
- MongoDB database access and versioned migrations.
- Transactional outbox, worker dispatch and webhook transport.
- Learning assignments.
- Platform administration: grants, step-up authorization, audit reads, MAD overview and demo-data governance.
- Tenant context, tenant-scoped MongoDB access and tenant demo fixtures.
- System-worker identity, credential verification and audit.

### Confirmed source-tree gaps to operationalize

- No Activity domain controller/service/module or Activity-specific persistence migration/test family was found under `services/api/src` or `services/api/test`.
- No Notifications domain controller/service/module, notification inbox/delivery worker, notification-specific migration or notification integration test family was found under those API paths.
- No dedicated Activity or Notifications React workspace/component or related frontend test family was found under `apps/web/src`; the current navigation entries route into the shared generic `DomainWorkspace`.
- The generic `DomainWorkspace` explicitly labels itself “Integration required” and “Not connected · unavailable for transactions”; its workflow tab is “Not executable yet”. It is an honest scope surface, not an operational implementation.
- The device workspace reports browser capabilities and storage readiness; those signals alone do not establish trusted-device registration, durable server synchronization, conflict handling or revocation.

### Required next implementation gates

1. Define authenticated Activity read contracts using server-derived subject and tenant context; add durable projection/read model, cursor pagination, retention and privacy controls.
2. Define Notifications preferences, inbox, delivery-attempt and channel contracts; add durable outbox-driven dispatch, idempotency, retries, suppression/consent and delivery observability.
3. Add dedicated responsive Activity and Notifications workspaces with loading, empty, error, unauthorized, retry, pagination and preference states. Never show a successful delivery state without provider/worker evidence.
4. Add MongoDB migrations/indexes, tenant-isolation and authorization tests, API contract tests, worker retry/idempotency tests and authenticated end-to-end coverage.
5. Only then remove the integration-required state for these workspaces and include them in live authenticated acceptance.

This inventory is a verified code-tree observation as of the inspected `main` tree; it does not assert that other deployment branches or external provider systems are absent.


## Accepted-applicant provisioning slice — implementation under review

The new branch `feat/authenticated-activity-workspace` adds the first operational admissions hand-off slice:

- API: `POST /admissions/applications/:applicationId/provision-student`, protected by `admissions.application.provision`.
- Preconditions: accepted application, canonical `expectedUpdatedAt`, active programme, and an existing active tenant membership containing the `student` role.
- Transaction: tenant student registry record + active subject-to-student identity link + transactional outbox event; migration `0038` makes the strict identity-link validator compatible with MongoDB-generated `_id` values.
- Retry: existing single identity link to a student record in the same programme is returned without duplicate inserts or duplicate event emission.
- Fail-closed cases: non-accepted/stale applications, missing student membership, inactive programme, ambiguous identity links, broken links and cross-programme identity reuse.
- Frontend: accepted reviewer-queue rows expose a “Provision student record” action; the response is validated before success is shown.
- Explicit non-goals: no identity-provider account creation, no role/membership grant, no automatic course selection/enrolment, and no claim of live deployment acceptance.

CI and CodeQL must pass before this branch is eligible for merge. The implementation is not counted as complete until those checks and authenticated MongoDB/HTTP acceptance tests pass.


## Authenticated Activity workspace — implementation slice

- **API:** `GET /activity/me?limit=25` is tenant-context and subject scoped. The route requires a verified authenticated principal and active tenant context; no additional role permission is needed to read the caller’s own activity. It returns a bounded recent-activity projection for the authenticated subject only.
- **Projection:** every transactional outbox append also writes a minimal activity record in the same MongoDB transaction. The projection contains the event type, aggregate reference, timestamp and authenticated subject; it deliberately excludes event payloads, credentials and platform audit records.
- **Storage:** migration `0039` creates a strict tenant-owned activity collection with tenant/subject timeline and unique event indexes.
- **Frontend:** the primary Activity tab now loads the authenticated feed, validates the response, supports refresh, and reports unavailable/unauthorized states rather than presenting a false empty state.
- **Security boundary:** platform MAC audit remains separate. Activity is visible only to the event's originating subject in the active tenant, with the authenticated tenant-context guard; no cross-subject read permission is granted.
- **Acceptance still required:** API/web CI, migration execution on the configured replica set, authenticated browser verification, and cross-tenant/subject authorization-denial tests. Existing historical outbox events are not backfilled by migration `0039`; the projection is populated for new events after deployment.


## Phase 232 — MAC hosting security boundary

PR [#651](https://github.com/developulms/ulms/pull/651) merged to `main` at `5bc7c7e7232d970a89fecae11dfb6217508aee09`. The Cloud & Hosting workspace is nested within the MAC boundary and the component defaults to deny unless both a current access token and an explicit server-verified platform-admin authorization decision are present. The application route currently supplies `platformAdminVerified={false}` until a trusted backend authorization integration is connected. This prevents accidental exposure but does not operationalise MAC environment management, Vercel synchronization or live deployment. The 91-module live acceptance count is unchanged; no module is promoted to verified by this security-only change.


## Phase 233 — MAC hosting server authorization

Migration `0050` adds the `platform.hosting.manage` grant permission to the strict platform-admin grant schema. The Cloud & Hosting route now calls `GET /platform/mac/access/hosting` before rendering privileged children. The API checks the trusted principal, signed recent-MFA step-up policy and active `platform.hosting.manage` grant, then transactionally records the allow/deny decision with integrity evidence. The browser does not assert platform-admin status. This closes the missing server authorization handshake for route access only; environment inventory and changes, secret-manager integration, Vercel synchronization, hosting provider operations, deployment orchestration and production lifecycle verification remain outstanding. A governed grant-issuance/approval workflow and an assigned active hosting grant are still required. Service-level and authenticated HTTP integration tests now cover grant/MFA allow-deny behavior and transactionally persisted audit evidence; CI remains pending on the PR. No 91-module completion status is changed by this phase.


## Follow-up evidence from 19 December 2026 — Phase 233 notification inbox foundation

- **Authenticated in-app notifications (feature branch, PR checks pending):** the API now includes a tenant-scoped notification module with a bounded current-subject inbox, unread count, recipient-owned read-state mutation and permission-gated send operation. A sender can create an in-app notification only for an active membership in the same tenant. Notification persistence and the outbox event are written within one MongoDB transaction. Migration 0051 applies a strict schema and recipient inbox/unread indexes. The Notifications frontend route is wired to a dedicated workspace, validates the response, refreshes on tenant changes and clears protected data on session expiry. API service/migration tests, a replica-set HTTP lifecycle test and frontend route/contract tests have been added. See `docs/frontend/phase-233-authenticated-notification-inbox.md`.
- **Not yet delivered:** email/SMS/push provider adapters, provider dispatch consumer, delivery receipts, retries/dead-letter handling, preferences, audience targeting, templates and scheduled campaigns. The current create response explicitly reports only in-app persistence. The outbox event is an integration signal, not proof of provider delivery. This feature branch is not merged and no live authenticated deployment acceptance is claimed.
- **Catalogue status:** do not promote the Communication and notices module or any other module to complete based on this slice alone. Keep the 91-module register and completion count unchanged until exact-head checks, tenant-isolation acceptance, provider delivery where required and live authenticated end-to-end verification are complete.
