# Recovered frontend parity — file-by-file disposition register

**Baseline:** recovered-repository comparison dated 2026-12-12.  
**Purpose:** close the 12-path frontend parity gap without reintroducing duplicate architecture or claiming unverified behavior.

This register is deliberately evidence-driven. “Pending review” means the recovered source and active replacement have not yet been compared in this work item. A filename being absent from the active tree is not proof that its behavior is missing.

| Recovered path | Required disposition | Evidence required before closure | Status |
|---|---|---|---|
| `apps/web/src/App.spec.tsx` | Port useful app-shell assertions into current Node test suite or supersede with equivalent coverage | Compare assertions with App.tsx, workspace-navigation tests and current route coverage | Pending review |
| `apps/web/src/GradebookWorkspace.test.tsx` | Port workflow assertions to active Gradebook architecture | Assessment lifecycle, roster permission split, identity projection, revision-safe scores, moderation, publication and release tests | Pending review |
| `apps/web/src/MacAuthorizationPolicyConsole.test.tsx` | Port security assertions; do not weaken privileged controls | Policy authorization, deny-by-default, tenant/platform scope, audit and failure-state tests | Pending review |
| `apps/web/src/MacDemoDataConsole.test.tsx` | Port governance assertions | Non-production restriction, approval lifecycle, audit, metadata-only listing, enable/disable/hide/remove behavior | Pending review |
| `apps/web/src/MadOperationsOverview.test.tsx` | Port operational-visibility assertions | Telemetry source provenance, stale/unavailable states, tenant aggregation boundaries and no fabricated metrics | Pending review |
| `apps/web/src/PlannedWorkspace.tsx` | Compare semantics; retain active honest planned-workspace behavior unless a missing journey is proven | No fabricated records, no simulated transactions, clear backend/permission contract boundary | Pending review |
| `apps/web/src/StudentReleasedResultsWorkspace.test.tsx` | Port results-history assertions | Authenticated student scope, release visibility, immutable history, empty/error states, no false transcript/GPA claims | Pending review |
| `apps/web/src/TenantDemoFixtureConsumer.test.tsx` | Port tenant fixture isolation assertions | Tenant-bound context, non-production-only fixture access, no cross-tenant leakage, MAC governance | Pending review |
| `apps/web/src/WorkspaceNavigation.tsx` | Do not restore a competing navigation owner; port any unique semantics | Compare against workspace-navigation.mjs, App shell, role-workspaces and route metadata | Pending review |
| `apps/web/src/auth/OidcSessionProvider.test.tsx` | Port security tests to the active session owner | Callback validation, state/nonce/PKCE, issuer/audience/signature/expiry validation, refresh and logout lifecycle | Pending review |
| `apps/web/src/auth/OidcSessionProvider.tsx` | Do not add a second session provider; selectively adapt missing behavior only | Compare against active auth-client.ts, callback handling and token validation; preserve one session owner | Pending review |
| `apps/web/src/ui/Primitives.spec.tsx` | Port accessibility/behavior assertions to current primitive implementation | Keyboard/focus behavior, labels, disabled states, semantic roles and responsive interaction | Pending review |

## Closure protocol

For each row:

1. Fetch and inspect the recovered file at the recorded recovered-repository tree.
2. Identify the active implementation and all current tests covering the same behavior.
3. Port missing assertions into the active architecture; never copy a duplicate provider, router or navigation owner.
4. Run the focused test and the full frontend suite, typecheck, production build and PWA verification.
5. Update this row with a commit/test reference and one of: **Ported**, **Superseded with evidence**, or **Retired with rationale**.
6. Update the frontend coverage matrix and roadmap in the same change if acceptance coverage or module status changes.

## Non-negotiable guardrails

- React + TypeScript + Vite + Tailwind, responsive web and PWA remain the frontend foundation.
- Preserve the approved modular, multi-card, multi-tabbed ULMS design and the 91-module catalogue.
- MAC remains the privileged platform control plane; MAD remains operational visibility.
- UI visibility is not authorization. Server-side tenant scope, RBAC/ABAC, MFA, privileged access and audit remain authoritative.
- Do not use mock success, fabricated institutional records or local-only state to imply a persisted business transaction.
- Do not mark a module complete based on navigation, component presence or source-level assertions alone.
