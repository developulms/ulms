# MAC/MAD recovered-work reconciliation and implementation gates

**Audit date:** 2026-12-11  
**Target repository:** `developulms/ulms`  
**Recovered source:** `helloinnovators4/ulms` (`main`)

This is a source-readiness audit, not a claim that recovered components are integrated or that their backend contracts exist in the target repository.

## Findings verified against repository source

### Target application

- `apps/web/src/App.tsx` already defines separate `mac` and `mad` navigation destinations and routes both to a shared `Governance` presentation.
- The current governance presentation is explicitly a foundation: control and observability domains are marked **Not connected** and identify the required authorization, audit, telemetry and service boundaries.
- The target API application module (`services/api/src/app.module.ts`) currently imports MongoDB, authentication, tenant context, migrations, outbox, academic and academic-organization modules. It does not import a MAC or MAD platform module.
- The target API source root currently contains `academic`, `authentication`, `authorization`, `common`, `database`, `events`, `system-workers` and `tenancy`; there is no `platform` source domain at this audit point.
- The target web package currently depends on React/React DOM and its Vite/TypeScript/Tailwind toolchain. Do not assume recovered UI components' additional libraries are available.

### Recovered original frontend assets

The recovered repository contains the following additional source files that are not present in the target `apps/web/src` root:

| Recovered asset | Intended responsibility | Integration gate |
|---|---|---|
| `MacDemoDataConsole.tsx` and test | MAC-managed synthetic test dataset inventory and approval workflow | Implement and test a platform-scoped demo-data API, independent approval, non-production enforcement and immutable audit first |
| `MacAuthorizationPolicyConsole.tsx` and test | MAC authorization policy change workflow | Reconcile against target authorization policy model; browser-supplied tenant IDs must never override trusted platform context |
| `MacPlatformAuditConsole.tsx` | MAC audit visibility | Define authorized, paginated, redacted audit query API and verify actor/tenant attribution |
| `MadOperationsOverview.tsx` and test | Read-only platform operational overview | Build provenance-backed telemetry/read models with freshness, authorization and no fabricated metrics |
| `TenantDemoFixtureConsumer.tsx` and test | Tenant-side consumption of approved demo fixtures | Enforce environment and tenant boundaries; never seed production |
| `WorkspaceNavigation.tsx` | Grouped role/workspace navigation | Reconcile with target navigation, deep-link and mobile behavior rather than replacing it wholesale |
| `ui/Primitives.tsx` | Shared accessible UI primitives and tabs | Compare with current design system and CSS before selective adoption |
| `auth/OidcSessionProvider.tsx` | Browser OIDC session implementation | Security review and contract comparison required; target uses `auth-client.ts`, so do not install a competing session owner |
| `StudentReleasedResultsWorkspace.tsx` and test | Student-facing released results | Port only after results release API, immutable result snapshot and tenant/learner authorization acceptance |
| `PwaUpdatePrompt.tsx` | PWA update notification | Compare with target PWA service-worker lifecycle and verified PWA build before adoption |

## Required integration sequence

1. **Platform API foundation**
   - Add a platform domain module and register it in `AppModule`.
   - Use trusted platform/tenant identity and existing authorization infrastructure; never trust a tenant identifier supplied only by the browser.
   - Define OpenAPI contracts, DTO validation, bounded pagination, error semantics and audit events for every write.
   - Add HTTP integration tests against the live three-member MongoDB replica set where persistence or transactions are involved.

2. **MAC authorization policy management**
   - Define policy schema, versioning, scope, validity windows and explicit deny/allow semantics.
   - Require privileged grant checks and configured MFA/step-up evidence.
   - Bind approval to the exact canonical payload and policy version; require an independent approver and prevent self-approval.
   - Record requested, approved/rejected, executed and failed transitions in append-only audit history.

3. **MAC demo-data governance**
   - Permit only synthetic fixtures in explicitly non-production TEST/SANDBOX environments.
   - Implement create, enable, disable, hide, unhide and remove as separately authorized operations.
   - Require independent approval for destructive or activation operations according to policy.
   - New datasets must start disabled and hidden. Production seeding and cross-tenant fixture reuse must be rejected server-side.
   - Test every operation against production-environment rejection and tenant isolation.

4. **MAC platform audit**
   - Expose read-only, scope-filtered audit queries with stable cursor pagination.
   - Redact secrets and sensitive payload fields; preserve immutable actor, target, action, tenant/platform scope, decision and timestamp evidence.

5. **MAD operational overview**
   - Read from real health, tenant onboarding, service, worker, database, resource, finance and alert telemetry.
   - Include source, freshness/last-updated time, coverage and unavailable/stale states for every metric.
   - Keep MAD read-only; route configuration changes through MAC authorization and audited command APIs.
   - Do not use hard-coded sample values as live platform metrics.

6. **Frontend integration**
   - Reuse the current app's shared request/session/tenant handling and established visual language.
   - Port recovered components in small slices only after their API contract and security tests merge.
   - Add component tests for loading, empty, stale, unauthorized, forbidden, validation, success and retry states.
   - Preserve keyboard navigation, responsive layouts, accessible labels and deep-link behavior.

## Acceptance checklist

- [ ] MAC and MAD use the same platform identity, authorization, tenant-context and audit foundations as the API.
- [ ] Platform-scoped operations are distinguishable from tenant-scoped operations and cannot be escalated by client-supplied identifiers.
- [ ] Independent approval is enforced server-side, including prevention of requester self-approval.
- [ ] Demo data is synthetic, isolated, disabled/hidden by default and impossible to create or activate in production.
- [ ] Audit records are immutable, attributable, paginated and redacted.
- [ ] MAD metrics are read-only, provenance-backed and freshness-aware.
- [ ] HTTP authorization and persistence integration tests pass against the configured replica set.
- [ ] Frontend components are integrated without a competing authentication/session owner.
- [ ] Documentation and module statuses are updated only after implementation and acceptance evidence is merged.

## Status

This audit records recovered implementation assets and the target repository's current integration boundaries. It does **not** mark MAC/MAD modules complete, does not claim the recovered UI is integrated, and does not treat the recovered repository's frontend as proof of production-ready backend behavior. The target's existing MAC/MAD governance screen remains an explicitly disconnected foundation until the gates above are met. The current 91-module catalogue records 11 In progress, 80 Planned, 0 fully implemented and 0 verified; earlier 7/84 snapshots are superseded.
