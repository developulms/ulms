# 91-module to workspace crosswalk (proposed)

**Status:** Initial proposed mapping for reconciliation; not a module-completion claim and not yet the approved 91-to-32 legacy-register crosswalk.

## Counting and mapping rules

- The source catalogue contains **91 atomic modules across 16 product-domain groupings**: 6 in progress, 85 planned, 0 fully implemented, 0 verified.
- The recovered original React navigation contains **38 workspace destinations**. A workspace is a user-interface entry point, not an atomic product module.
- One module may appear in multiple workspaces; multiple modules may contribute to one workspace.
- The mapping below is a proposed UI-surface association based on the module and workspace definitions. It does not imply that the workspace's complete domain workflows exist.
- The legacy recovered-repository register separately reports **32 specified / 0 complete / 7 foundation-only / 25 not started**. A stable-ID mapping from those 32 legacy entries to the 91 atomic IDs remains outstanding. Do not add or substitute these counts.

## Proposed mapping of all 91 atomic modules

| Atomic module ID | Module | Proposed workspace destination(s) |
|---|---|---|
| PLT-001 | Tenant context and isolation | tenant-management, identity-access, mac |
| PLT-002 | Tenant provisioning and lifecycle | tenant-management, tenant-lifecycle, mac |
| PLT-003 | Platform configuration registry | mac |
| PLT-004 | Feature flags and policy controls | mac, policies |
| PLT-005 | Institutional organization hierarchy | academic-structure, tenant-management |
| PLT-006 | Localization and regional settings | mac, tenant-management |
| IAM-001 | Authentication and session lifecycle | identity-access |
| IAM-002 | Multi-factor authentication | identity-access, mac |
| IAM-003 | Role-based access control (RBAC) | identity-access, policies |
| IAM-004 | Attribute-based access control (ABAC) | identity-access, policies |
| IAM-005 | Privileged access management | identity-access, mac, policies |
| IAM-006 | User lifecycle and identity provisioning | identity-access, tenant-management, admissions, student-records, staff |
| IAM-007 | Security and administrative audit trail | audit |
| IAM-008 | Secret and credential management | mac, hosting |
| ACA-001 | Academic calendar and term management | academic-structure |
| ACA-002 | Faculty, school and department management | academic-structure, staff |
| ACA-003 | Program and curriculum management | academic-structure |
| ACA-004 | Course catalog management | academic-structure, courses |
| ACA-005 | Class, cohort and section management | courses |
| ACA-006 | Student admission and enrollment | admissions, student-records |
| ACA-007 | Academic progression and standing | student-records, gradebook |
| ACA-008 | Timetable and room scheduling | timetable-attendance |
| LRN-001 | Course learning workspace | courses |
| LRN-002 | Learning content management | learning-content |
| LRN-003 | Learning activities and resources | learning-content, courses |
| LRN-004 | Assignment creation and submission | courses, assessments, gradebook |
| LRN-005 | Assessment and examination management | assessments, gradebook |
| LRN-006 | Learning gradebook | gradebook |
| LRN-007 | Class attendance management | timetable-attendance |
| LRN-008 | Course discussions and collaboration | courses, communications |
| REC-001 | Grade entry | gradebook |
| REC-002 | Grade review and approval | gradebook |
| REC-003 | Results publication | gradebook, student-results |
| REC-004 | Academic record management | student-records |
| REC-005 | Academic transcript management | transcripts |
| PPL-001 | Student profile management | student-records |
| PPL-002 | Staff and faculty profiles | staff |
| PPL-003 | Academic responsibilities | staff |
| PPL-004 | Staff assignments and availability | staff, timetable-attendance |
| PPL-005 | People documents and credentials | records-management, student-records, staff |
| FIN-001 | Fee structure and pricing rules | finance |
| FIN-002 | Student billing and account ledger | finance |
| FIN-003 | Payment processing | finance, partners |
| FIN-004 | Receipts and payment confirmations | finance |
| FIN-005 | Scholarships, sponsorships and waivers | finance, admissions, student-services |
| FIN-006 | Refunds and financial adjustments | finance |
| FIN-007 | Finance reconciliation and reporting | finance, reporting |
| LIB-001 | Library catalog and holdings | library |
| LIB-002 | Digital library resources | library, learning-content |
| LIB-003 | Circulation and loan management | library |
| LIB-004 | Reservations and holds | library |
| LIB-005 | Library fines and charges | library, finance |
| COM-001 | Notice and announcement publishing | communications, notifications |
| COM-002 | Audience targeting and segmentation | communications, notifications |
| COM-003 | Notification delivery orchestration | notifications, communications |
| COM-004 | Communication templates | communications, notifications |
| COM-005 | User communication preferences | notifications, communications |
| MAC-001 | Tenant administration console | mac, tenant-management, tenant-lifecycle |
| MAC-002 | Platform configuration console | mac |
| MAC-003 | Security policy administration | mac, policies, identity-access |
| MAC-004 | Integration and infrastructure administration | mac, hosting, partners, developer |
| MAC-005 | Demo-data lifecycle management | mac, tenant |
| MAD-001 | Platform and service health overview | mad |
| MAD-002 | Tenant activity and onboarding visibility | mad, tenant-management, tenant-lifecycle |
| MAD-003 | Service performance and reliability metrics | mad, hosting |
| MAD-004 | Resource utilization and capacity view | mad, hosting |
| MAD-005 | Financial metrics and operational alerts | mad, finance, reporting |
| INT-001 | Provider adapter framework | partners, developer |
| INT-002 | Webhook intake and verification | partners, developer |
| INT-003 | Durable event and transactional outbox | audit, mac, developer |
| INT-004 | Payment orchestration | finance, partners |
| INT-005 | Hosting and infrastructure orchestration | hosting, mac |
| DEV-001 | Developer API gateway and contracts | developer |
| DEV-002 | API credentials, scopes and quotas | developer |
| DEV-003 | ULMS SDK distribution and compatibility | developer |
| DEV-004 | Extension registry and lifecycle | marketplace, developer |
| OFF-001 | Progressive Web App shell and installability | devices (shared application foundation) |
| OFF-002 | IndexedDB local persistence | devices |
| OFF-003 | Durable offline synchronization engine | devices |
| OFF-004 | Synchronization conflict resolution | devices |
| OFF-005 | ULMS Device SDK and device registration | devices |
| OPS-001 | Background worker and job orchestration | hosting, mac |
| OPS-002 | Centralized logs, metrics and traces | mad, hosting |
| OPS-003 | Health checks and alert management | mad, hosting |
| OPS-004 | Backup and restore operations | hosting, mac |
| OPS-005 | Deployment and environment configuration | hosting, mac |
| OPS-006 | Incident response and disaster recovery | hosting, mad |
| ANA-001 | Institutional reporting framework | reporting |
| ANA-002 | Operational and academic analytics | reporting, mad |
| ANA-003 | Secure export and scheduled report delivery | reporting, records-management |
| ANA-004 | Cross-domain search and discovery | search |

## Workspace destinations with no dedicated atomic module in catalog v0.1.0

These are scope gaps or non-product utilities, not reasons to silently expand or distort existing module definitions:

| Workspace ID | Current workspace purpose | Reconciliation treatment |
|---|---|---|
| `tenant` | Read-only synthetic tenant test-fixture workspace | Test utility; not a product module. Demo-data lifecycle governance is separately covered by MAC-005. |
| `student-services` | Student support cases and service workflows | No dedicated student-support/case-management atomic module. Add through a documented catalog revision. |
| `research` | Research projects, proposals, grants and ethics | No dedicated research-administration atomic module. |
| `quality` | Quality assurance, programme review and accreditation | No dedicated quality/accreditation atomic module. |
| `facilities` | Facilities, rooms, assets and maintenance | No dedicated facilities/asset-management atomic module. |
| `ai-gateway` | Governed AI provider access, routing and usage controls | No dedicated AI gateway atomic module. |
| `agents` | Governed autonomous agents and automation | No dedicated agent/workflow orchestration atomic module. |
| `billing` | Platform subscriptions, entitlements, usage metering and billing | No dedicated platform-billing atomic module. FIN-002 is student billing and is not equivalent. |

Some mappings are intentionally partial: for example, DEV-004 covers an extension registry but does not by itself deliver every marketplace capability; FIN-005 covers scholarships/waivers but does not deliver the complete student-services workspace; and OFF-001–OFF-005 cover offline/device foundations rather than a complete offline version of every domain workflow.

## Next reconciliation work

1. Review and approve or revise the proposed workspace associations with the original workspace owners and module definitions.
2. Build the separate 91-atomic-ID to 32-legacy-register-entry crosswalk, recording one-to-many and many-to-one relationships explicitly.
3. Add missing product modules only through a versioned catalog change with dependencies and acceptance criteria.
4. Keep each module's implementation status tied to code, tests, tenant/security verification and documentation evidence.
5. Update the original and current repositories' module, roadmap, workspace and visual registers together after the crosswalk is reviewed.

This mapping is a planning aid. It does not authorize implementation shortcuts, imply authorization, or mark any workspace or module complete.
