# Frontend workspace coverage — Phase 105

## Purpose

This phase expands the current React application navigation with the additional institutional and ecosystem workspaces identified during the recovered-repository comparison. It preserves the current repository's API-backed calendar, organization, Gradebook and student released-results implementations rather than replacing them with the recovered repository's older generic workspace shell.

## Added workspace routes

The following 22 routes are now discoverable through the responsive application navigation and render the shared accessible domain-workspace experience:

| Route | Workspace |
|---|---|
| `policies` | Authorization policies |
| `audit` | Platform audit events |
| `identityAccess` | Identity and access management |
| `tenantLifecycle` | Global tenant lifecycle |
| `admissions` | Admissions and applicants |
| `academicStructure` | Academic structure and curriculum |
| `learningContent` | Learning content and resources |
| `timetableAttendance` | Timetabling and attendance |
| `notifications` | Notifications and messaging |
| `research` | Research administration |
| `quality` | Quality and accreditation |
| `facilities` | Facilities and assets |
| `reporting` | Analytics and reporting |
| `search` | Search and discovery |
| `recordsManagement` | Records management |
| `hosting` | Cloud and hosting |
| `aiGateway` | AI Gateway |
| `agents` | Governed agents and automation |
| `marketplace` | Marketplace and extensions |
| `partners` | Partner onboarding |
| `billing` | Platform billing and entitlements |
| `studentServices` | Student services and support |

## Shared workspace behavior

Each added workspace exposes the shared Overview, Workflows, Module Scope, and Access & Governance tabs. The module scope is derived from the canonical 91-module catalogue, not copied into per-screen inventories. The shared UI makes intended user journeys, relevant records, personas and security rules visible while keeping the API boundary explicit.

## Completion boundary

**These routes are frontend navigation and information-architecture coverage, not completed business workflows.** The shared workspace explicitly identifies pending domain APIs, does not fabricate institutional records, and does not simulate successful transactions. Each domain still requires its own approved API contracts, tenant-scoped persistence, server-side RBAC/ABAC, validation, audit evidence, accessible forms/tables, loading/error/empty states, and unit/integration/end-to-end acceptance tests before it can be marked functional or verified.

Existing concrete workspaces remain separate: academic calendar and organization operations, the Gradebook vertical slice, authenticated released student results, MAC governance, and MAD operational overview. Their existing implementations and boundaries are not replaced by this phase.

## Acceptance checks

- Every added route appears in the application navigation and resolves to its own workspace configuration.
- Each workspace filters modules by the exact workstream names in `module-catalog-data.ts`.
- The common workspace tabs retain keyboard navigation and accessible tab semantics.
- Pending APIs are labelled honestly; no fake data or successful write behavior is introduced.
- The frontend typecheck, production build, PWA verification, and repository CI must pass on the exact PR head.

## Next implementation sequence

1. Add contract-backed workflows to identity/access, tenant lifecycle, admissions and academic structure.
2. Connect research, quality, facilities, records management and student services to their domain APIs.
3. Build reporting/search, notification and integration/hosting operational screens from authoritative service contracts.
4. Implement AI gateway, agent governance, marketplace, partner and platform billing workflows behind explicit privileged policies.
5. Add cross-workspace role-based navigation and browser-level acceptance coverage without weakening server-side authorization.
