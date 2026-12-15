# ULMS verified frontend capability demonstration

**Evidence snapshot:** 2026-12-15  
**Repository:** `developulms/ulms`  
**Purpose:** Preserve the capability walkthrough presented in ChatGPT and prevent a visual workspace, route, scaffold or roadmap record from being misrepresented as a live operational feature.

## Demonstration boundary

The ChatGPT capability explorer is an interactive, in-chat representation of implementation evidence. It is **not** the running React/Vite application, does not call ULMS APIs, and does not display live institutional data. It must never be described as a production deployment or a live application session.

A live deployment URL was not verified during this evidence snapshot. The repository metadata reported no homepage and GitHub Pages was disabled. Since the earlier snapshot, PR #510 merged provider-neutral Vercel and SFTP/FTPS static-frontend deployment workflows and provider capability documentation. PR #511 then merged post-transfer HTTPS smoke verification: the Vercel workflow checks the provider-returned deployment URL, while the shared-hosting workflow requires an explicit HTTPS site URL and checks the deployed ULMS shell. These workflows are manual-dispatch deployment adapters; they do not prove that a provider account/project, secrets, domain, API runtime, worker runtime, MongoDB, or identity provider is configured, and no deployment was executed or live URL verified by these changes. The shared-hosting workflow deploys only the static frontend. The Vercel workflow likewise validates the frontend deployment, not the full ULMS ecosystem lifecycle.

## Deployment workflow evidence (2026-12-15)

- PR [#510](https://github.com/developulms/ulms/pull/510) merged the Vercel and shared-hosting frontend deployment workflow foundations and provider-neutral deployment documentation after required CI/security/governance checks passed.
- PR [#511](https://github.com/developulms/ulms/pull/511) added provider-returned URL validation and post-transfer HTTPS smoke checks for the static ULMS frontend. Its exact-head ULMS CI, CodeQL, Dependency Review and Repository Governance checks all passed before squash merge `4a0113cc3e8b3250783844d03a69e967fc1f9ff8`.
- Neither PR configured external provider accounts or secrets, deployed an application, or verified a production URL. No authenticated API call, tenant-isolation flow, worker execution, MongoDB transaction, or full lifecycle acceptance was performed by the static deployment smoke check.

## Capability states

Use these meanings consistently in the frontend, demos, roadmap and reports:

- **Operational / API-backed:** a real implemented API-backed slice exists and its behavior is supported by code/tests. This label applies only to the named slice, not the entire module.
- **Partially operational:** some real workflows exist, but required lifecycle, integrations, permissions, acceptance or adjacent capabilities remain incomplete.
- **Not yet operational / not verified:** no sufficient implementation evidence establishes the named capability as usable. A route, card, menu item, mock data or catalogue entry is not proof.
- **Deployment pending:** the deployment adapter/workflow exists but required provider account, project identifiers, secrets, DNS or hosting configuration are unavailable. This is not a successful deployment.

## Verified workspace walkthrough

### Master Admin Dashboard (MAD)

**Status: Operational — partial scope.**

A read-only API-backed overview calls `/platform/mad/overview`. It validates responses, handles authorization and service errors, protects against stale requests and uses visibility-aware periodic refresh. Verified aggregates include platform administrator grants, pending demo-data approvals, active tenant memberships, isolated demo dataset aggregates and platform administration audit outcomes.

Not yet represented as complete: service telemetry, infrastructure/resource utilization, financial metrics, alerting, tenant drill-down and full platform operational monitoring.

### Master Admin Console (MAC)

**Status: Partially operational.**

Verified slices include MAC demo-data lifecycle execution and the bounded read-only platform administrator grant inventory. Demo-data controls include create, enable, disable, hide, unhide and remove, with approval separation, fresh privileged MFA, transaction-bound audit evidence and non-production safeguards.

The environment configuration console remains explicitly pending: no backend environment-configuration control-plane API or Vercel synchronization API was exposed in the inspected implementation. It does not read, save, expose or synchronize environment secrets.

### Academic administration

**Status: Partially operational.**

Verified API-backed slices include academic organization hierarchy, academic calendars and term governance, versioned calendar policies, course catalogue/offering lifecycle, curriculum versions, admissions intake/application/review, registrar enrolment and authenticated student self-service enrolment.

Outstanding acceptance/integration includes downstream calendar dependency adapters, registration/examination workflow integration, cancellation compensation/rollback, production identity-provider browser acceptance and other timetable/attendance/assessment/finance dependencies.

### Gradebook and results

**Status: Partially operational.**

Verified slices include assessment/result snapshots, governed result release, student released-results history, response validation and accessible contextual action names.

This does not establish complete transcript generation, GPA/CGPA, progression, graduation checks, appeals, resits or all academic records workflows.

### Learning & Teaching

**Status: Partially operational.**

A tenant-scoped vertical slice supports assignment creation/publication, enrolled-student discovery, text submission/resubmission and instructor feedback/return. Broader course content, attendance, discussions and assessment-to-gradebook linkage remain incomplete.

### Devices & Offline

**Status: Partially operational.**

PWA installation prompting, install outcome handling and reconciliation of browser standalone display state with application install events are implemented. Trusted-device enrollment, protected academic-data caching and durable offline synchronization are not yet implemented. Installation state is not proof of device trust or offline readiness.

### Finance, Library and Transcripts

**Status: Not yet operational / not verified as complete API-backed domains.**

The inspected repository evidence did not establish complete finance (fees, invoices, payments, ledgers), library (catalogue, circulation, reservations, fines) or transcript/progression workflows. Keep these areas visible in the product scope, but label their implementation honestly.

## Frontend scope and coverage

The canonical catalogue contains 91 modules across 16 workstreams. The current matrix records 11 In progress and 80 Planned. These are roadmap labels, not completion counts. Automated coverage of 54 application views, 43 generic workspace configurations, 16 workstream-to-route mappings and catalogue navigation is scope/navigation protection—not proof of complete workflows.

The approved interface direction remains modular, multi-card, multi-tabbed, responsive web/PWA, with dedicated operational workspaces. MAC and MAD remain first-class platform governance surfaces.

## Live deployment verification checklist

A live application may be declared available only after all of the following are verified:

1. A real provider project or deployment record is accessible.
2. The deployment URL is returned by the provider or verified from its control plane (never guessed).
3. The URL responds successfully over HTTPS.
4. The expected ULMS build/version is identifiable.
5. The frontend loads without fatal runtime errors.
6. Required API and identity dependencies are reachable and correctly configured.
7. Authentication and tenant boundaries are tested; a static shell alone is not production acceptance.

## Related records

- [91-module frontend coverage matrix](91-module-frontend-coverage-matrix.md)
- [Deployment capability and provider adapter strategy](../deployment/README.md)

## Tenant and destination state isolation

PR [#514](https://github.com/developulms/ulms/pull/514) adds a tenant-and-destination keyed remount for the generic domain workspace. Changing the active tenant or workspace destination now resets local workspace navigation, search, status-filter and module-selection state rather than carrying it into the next context. A regression test covers this boundary.

This is a frontend state-isolation safeguard, not a substitute for server-enforced tenant isolation. Generic domain workspaces remain explicitly non-executable until their tenant-scoped APIs, authorization policies, audit events and end-to-end tests are implemented. The change does not add finance, library, communications, records, staff-lifecycle or other missing domain services, and does not establish a live authenticated deployment.
