# Frontend governance workspaces — Phase 106

## Reconciliation source

Phase 106 ports the following concrete React workspaces from the recovered `helloinnovators4/ulms` repository into the current `developulms/ulms` application. The original components were reviewed as source artifacts and integrated into the existing current-app navigation and in-memory OIDC session, rather than replacing the current application shell.

| Recovered component | Current application destination | Responsibility |
|---|---|---|
| `MacDemoDataConsole.tsx` | MAC | TEST/SANDBOX dataset inventory, fixture template preview, two-person approval and controlled create/enable/disable/hide/unhide/remove lifecycle |
| `MacAuthorizationPolicyConsole.tsx` | Authorization policies | Tenant-scoped policy change payload, independent approval decision and exact approved-payload application |
| `MacPlatformAuditConsole.tsx` | Platform audit | Bounded, read-only, integrity-verified audit event search with cursor pagination |
| `MadOperationsOverview.tsx` | MAD | Authenticated read-only platform aggregate metrics and demo-data/audit outcome summaries |
| `ui/Primitives.tsx` | Shared UI | Accessible headers, cards, metrics, feedback, tables, form fields, tabs and responsive dashboard layout |

## Security and integration boundaries

- Components receive the current application's in-memory access token; they do not persist or independently acquire credentials.
- Requests omit browser credentials and disable caching for privileged platform endpoints.
- The API remains authoritative for platform grants, recent MFA, separation of duties, tenant scope, approval binding, audit integrity and lifecycle validation.
- Demo-data lifecycle is constrained to TEST and SANDBOX. Production demo-data seeding is prohibited.
- Audit search is read-only, limited to a maximum 31-day range and 50 events per page.
- MAD is read-only. Its aggregate endpoint is not a substitute for telemetry pipelines, and unavailable metrics are never fabricated.
- Policy validity timestamps are checked in the UI and must also be validated by the server.
- A successful UI interaction is reported only after the API confirms it.

## Acceptance and verification boundary

The current branch includes the UI components, routing, shared primitives and styles. Before merge, exact-head repository checks must verify TypeScript, production build, PWA output, tests, security scans and documentation governance. The backend endpoint contracts and production role/MFA grants must be verified against the current development branch; the existence of a recovered frontend component alone does not establish that its API is deployed or operational.

## Next implementation priorities

1. Reconcile and verify tenant lifecycle provisioning, onboarding, suspension and deprovisioning interfaces against current tenant APIs.
2. Build admissions applicant queues, application detail, document review, decision and enrollment hand-off screens against authoritative APIs.
3. Build academic structure/programme/curriculum management with versioning, approval and effective-date workflows.
4. Implement faculty/staff, student records, timetable/attendance and student services workflows.
5. Connect notifications, research, quality, facilities, records, reporting and search.
6. Implement integrations, hosting, AI gateway, agent governance, marketplace, partner and billing screens.
7. Add browser-level role/tenant acceptance tests for every operational workspace.

No module is marked complete by this UI migration alone.


## Current API availability finding

A current-branch inspection of `services/api/src/platform-admin/` found only `platform-admin-step-up.ts`. The demo-data, authorization-policy, platform-audit-read and MAD overview routes used by the recovered components are therefore **not yet verified as implemented in the current API service**. These route contracts originate from the recovered original repository. The frontend migration deliberately surfaces authentication, authorization and API errors rather than displaying fabricated records, but the screens must not be described as production-operational until the corresponding services/controllers are reconciled into the current NestJS/Fastify API, tested against the current MongoDB-native security and audit foundations, and deployed to the configured API base URL.
