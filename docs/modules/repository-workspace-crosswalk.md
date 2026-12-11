# 91-module to workspace crosswalk (proposed)

**Status:** Initial proposed mapping for reconciliation; not a module-completion claim and not yet the approved 91-to-32 legacy-register crosswalk.

## Counting and mapping rules

- The source catalogue contains **91 atomic modules across 16 product-domain groupings**: 7 in progress, 84 planned, 0 fully implemented, 0 verified.
- The recovered original React navigation contains **38 workspace destinations**. A workspace is a user-interface entry point, not an atomic product module.
- One module may appear in multiple workspaces; multiple modules may contribute to one workspace.
- The mapping below is a proposed UI-surface association based on the module and workspace definitions. It does not imply that the workspace's complete domain workflows exist.
- The legacy recovered-repository register separately reports **32 specified / 0 complete / 7 foundation-only / 25 not started**. A stable-ID mapping from those 32 legacy entries to the 91 atomic IDs remains outstanding. Do not add or substitute these counts.

## Proposed mapping of all 91 atomic modules

The final column derives the original workspace's `code` field (DOC-049 through DOC-080). It is a navigation-to-document traceability hint; it does not independently verify that every legacy specification's acceptance criteria are fully decomposed into the mapped atomic rows.

| Atomic module ID | Module | Proposed workspace destination(s) | Legacy DOC reference(s) (derived) |
|---|---|---|---|
| PLT-001 | Tenant context and isolation | tenant-management, identity-access, mac | DOC-049, DOC-050, DOC-070 |
| PLT-002 | Tenant provisioning and lifecycle | tenant-management, tenant-lifecycle, mac | DOC-049, DOC-070, DOC-079 |
| PLT-003 | Platform configuration registry | mac | DOC-070 |
| PLT-004 | Feature flags and policy controls | mac, policies | DOC-050, DOC-070 |
| PLT-005 | Institutional organization hierarchy | academic-structure, tenant-management | DOC-049, DOC-053 |
| PLT-006 | Localization and regional settings | mac, tenant-management | DOC-049, DOC-070 |
| IAM-001 | Authentication and session lifecycle | identity-access | DOC-050 |
| IAM-002 | Multi-factor authentication | identity-access, mac | DOC-050, DOC-070 |
| IAM-003 | Role-based access control (RBAC) | identity-access, policies | DOC-050, DOC-070 |
| IAM-004 | Attribute-based access control (ABAC) | identity-access, policies | DOC-050, DOC-070 |
| IAM-005 | Privileged access management | identity-access, mac, policies | DOC-050, DOC-070 |
| IAM-006 | User lifecycle and identity provisioning | identity-access, tenant-management, admissions, student-records, staff | DOC-049, DOC-050, DOC-051, DOC-052, DOC-061 |
| IAM-007 | Security and administrative audit trail | audit | DOC-070 |
| IAM-008 | Secret and credential management | mac, hosting | DOC-070, DOC-072 |
| ACA-001 | Academic calendar and term management | academic-structure | DOC-053 |
| ACA-002 | Faculty, school and department management | academic-structure, staff | DOC-053, DOC-061 |
| ACA-003 | Program and curriculum management | academic-structure | DOC-053 |
| ACA-004 | Course catalog management | academic-structure, courses | DOC-053, DOC-054 |
| ACA-005 | Class, cohort and section management | courses | DOC-054 |
| ACA-006 | Student admission and enrollment | admissions, student-records | DOC-051, DOC-052 |
| ACA-007 | Academic progression and standing | student-records, gradebook | DOC-052, DOC-057 |
| ACA-008 | Timetable and room scheduling | timetable-attendance | DOC-058 |
| LRN-001 | Course learning workspace | courses | DOC-054 |
| LRN-002 | Learning content management | learning-content | DOC-055 |
| LRN-003 | Learning activities and resources | learning-content, courses | DOC-054, DOC-055 |
| LRN-004 | Assignment creation and submission | courses, assessments, gradebook | DOC-054, DOC-056, DOC-057 |
| LRN-005 | Assessment and examination management | assessments, gradebook | DOC-056, DOC-057 |
| LRN-006 | Learning gradebook | gradebook | DOC-057 |
| LRN-007 | Class attendance management | timetable-attendance | DOC-058 |
| LRN-008 | Course discussions and collaboration | courses, communications | DOC-054, DOC-059 |
| REC-001 | Grade entry | gradebook | DOC-057 |
| REC-002 | Grade review and approval | gradebook | DOC-057 |
| REC-003 | Results publication | gradebook, student-results | DOC-052, DOC-057 |
| REC-004 | Academic record management | student-records | DOC-052 |
| REC-005 | Academic transcript management | transcripts | DOC-057 |
| PPL-001 | Student profile management | student-records | DOC-052 |
| PPL-002 | Staff and faculty profiles | staff | DOC-061 |
| PPL-003 | Academic responsibilities | staff | DOC-061 |
| PPL-004 | Staff assignments and availability | staff, timetable-attendance | DOC-058, DOC-061 |
| PPL-005 | People documents and credentials | records-management, student-records, staff | DOC-052, DOC-061 |
| FIN-001 | Fee structure and pricing rules | finance | DOC-060 |
| FIN-002 | Student billing and account ledger | finance | DOC-060 |
| FIN-003 | Payment processing | finance, partners | DOC-060, DOC-077 |
| FIN-004 | Receipts and payment confirmations | finance | DOC-060 |
| FIN-005 | Scholarships, sponsorships and waivers | finance, admissions, student-services | DOC-051, DOC-060, DOC-063 |
| FIN-006 | Refunds and financial adjustments | finance | DOC-060 |
| FIN-007 | Finance reconciliation and reporting | finance, reporting | DOC-060, DOC-067 |
| LIB-001 | Library catalog and holdings | library | DOC-062 |
| LIB-002 | Digital library resources | library, learning-content | DOC-055, DOC-062 |
| LIB-003 | Circulation and loan management | library | DOC-062 |
| LIB-004 | Reservations and holds | library | DOC-062 |
| LIB-005 | Library fines and charges | library, finance | DOC-060, DOC-062 |
| COM-001 | Notice and announcement publishing | communications, notifications | DOC-059, DOC-068 |
| COM-002 | Audience targeting and segmentation | communications, notifications | DOC-059, DOC-068 |
| COM-003 | Notification delivery orchestration | notifications, communications | DOC-059, DOC-068 |
| COM-004 | Communication templates | communications, notifications | DOC-059, DOC-068 |
| COM-005 | User communication preferences | notifications, communications | DOC-059, DOC-068 |
| MAC-001 | Tenant administration console | mac, tenant-management, tenant-lifecycle | DOC-049, DOC-070, DOC-079 |
| MAC-002 | Platform configuration console | mac | DOC-070 |
| MAC-003 | Security policy administration | mac, policies, identity-access | DOC-050, DOC-070 |
| MAC-004 | Integration and infrastructure administration | mac, hosting, partners, developer | DOC-070, DOC-072, DOC-076, DOC-077 |
| MAC-005 | Demo-data lifecycle management | mac, tenant | DOC-070 |
| MAD-001 | Platform and service health overview | mad | DOC-071 |
| MAD-002 | Tenant activity and onboarding visibility | mad, tenant-management, tenant-lifecycle | DOC-049, DOC-071, DOC-079 |
| MAD-003 | Service performance and reliability metrics | mad, hosting | DOC-071, DOC-072 |
| MAD-004 | Resource utilization and capacity view | mad, hosting | DOC-071, DOC-072 |
| MAD-005 | Financial metrics and operational alerts | mad, finance, reporting | DOC-060, DOC-067, DOC-071 |
| INT-001 | Provider adapter framework | partners, developer | DOC-076, DOC-077 |
| INT-002 | Webhook intake and verification | partners, developer | DOC-076, DOC-077 |
| INT-003 | Durable event and transactional outbox | audit, mac, developer | DOC-070, DOC-076 |
| INT-004 | Payment orchestration | finance, partners | DOC-060, DOC-077 |
| INT-005 | Hosting and infrastructure orchestration | hosting, mac | DOC-070, DOC-072 |
| DEV-001 | Developer API gateway and contracts | developer | DOC-076 |
| DEV-002 | API credentials, scopes and quotas | developer | DOC-076 |
| DEV-003 | ULMS SDK distribution and compatibility | developer | DOC-076 |
| DEV-004 | Extension registry and lifecycle | marketplace, developer | DOC-075, DOC-076 |
| OFF-001 | Progressive Web App shell and installability | devices (shared application foundation) | DOC-078 |
| OFF-002 | IndexedDB local persistence | devices | DOC-078 |
| OFF-003 | Durable offline synchronization engine | devices | DOC-078 |
| OFF-004 | Synchronization conflict resolution | devices | DOC-078 |
| OFF-005 | ULMS Device SDK and device registration | devices | DOC-078 |
| OPS-001 | Background worker and job orchestration | hosting, mac | DOC-070, DOC-072 |
| OPS-002 | Centralized logs, metrics and traces | mad, hosting | DOC-071, DOC-072 |
| OPS-003 | Health checks and alert management | mad, hosting | DOC-071, DOC-072 |
| OPS-004 | Backup and restore operations | hosting, mac | DOC-070, DOC-072 |
| OPS-005 | Deployment and environment configuration | hosting, mac | DOC-070, DOC-072 |
| OPS-006 | Incident response and disaster recovery | hosting, mad | DOC-071, DOC-072 |
| ANA-001 | Institutional reporting framework | reporting | DOC-067 |
| ANA-002 | Operational and academic analytics | reporting, mad | DOC-067, DOC-071 |
| ANA-003 | Secure export and scheduled report delivery | reporting, records-management | DOC-067 |
| ANA-004 | Cross-domain search and discovery | search | DOC-069 |

## Workspace destinations with no dedicated atomic module in catalog v0.1.0

These are scope gaps or non-product utilities, not reasons to silently expand or distort existing module definitions:

| Workspace ID | Current workspace purpose | Reconciliation treatment |
|---|---|---|---|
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
