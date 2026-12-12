# ULMS frontend open-source reuse and licensing register

**Reviewed:** 2026-12-12  
**Target architecture:** React 19, TypeScript, Vite, Tailwind CSS 4, ULMS modular application and existing domain APIs.

## Reuse policy

ULMS may reuse third-party code only after checking the exact repository, version, license, dependency tree, notices, security posture and compatibility with the current stack. Public availability is not permission to copy code. Prefer permissive components and documented integration patterns. Keep ULMS domain workflows, authorization, tenant context, audit semantics and visual product identity in ULMS-owned code.

## Candidates

| Source | Useful capability | License evidence | ULMS decision |
|---|---|---|---|
| [shadcn/ui](https://github.com/shadcn-ui/ui) | Copy-owned React components, accessible patterns, forms, dialogs, tabs and menus | Repository README states MIT | Preferred component-pattern source. Audit each copied file and its underlying Radix/Base UI dependencies. Adopt selectively; do not wholesale replace existing ULMS primitives. |
| [react-admin](https://github.com/marmelab/react-admin) | API-backed React admin patterns, data providers, authentication hooks, permission-aware CRUD, filters, forms, notifications and datagrids | Repository identifies MIT | Strong reference for API-provider and administrative CRUD acceleration. Evaluate isolated components/patterns against ULMS styling and tenant/ABAC contracts; do not replace the approved multi-workspace shell or add the framework wholesale without a dependency/architecture review. |
| [Refine](https://github.com/refinedev/refine) | Headless React framework for CRUD-heavy internal tools, data providers, auth/access control and routing | Repository identifies MIT | Candidate for isolated admin CRUD domains where ULMS APIs are mature. Evaluate core-only adoption and a ULMS-owned data provider; do not replace the approved shell or generate screens before API/authorization contracts exist. |
| [TanStack Query](https://github.com/TanStack/query) | Server-state caching, pagination, mutation lifecycle, cancellation and refetching | Repository LICENSE is MIT | Strong candidate for shared API query/mutation infrastructure after auditing current request hooks and cache invalidation patterns. Do not duplicate existing request lifecycle infrastructure without a migration plan. |
| [Radix Primitives](https://github.com/radix-ui/primitives) | Accessible headless React primitives for dialogs, menus, tabs, popovers and other controls | Repository LICENSE is MIT | Preferred candidate for incremental accessible control gaps while preserving ULMS styling. Audit exact packages and dependencies; reuse only where current components lack equivalent behavior. |
| [Open edX frontend-platform](https://github.com/openedx/frontend-platform) | Micro-frontend platform patterns for authentication clients, analytics, logging, internationalization and app initialization | Open edX repository ecosystem generally uses AGPLv3; verify each repository's LICENSE before any reuse | Architecture reference only unless legal review explicitly approves AGPL obligations. Do not copy code into ULMS by default. |
| [Open edX frontend-app-learning](https://github.com/openedx/frontend-app-learning) | Mature course learning UX and learning workflow patterns | Repository metadata identifies AGPLv3 | Workflow and UX reference only by default; no source copying without legal approval. |
| [Open edX frontend-app-discussions](https://github.com/openedx/frontend-app-discussions) | Discussion/forum UX and feature organization | Repository README identifies AGPLv3 | Workflow and UX reference only by default; no source copying without legal approval. |
| [TanStack Table](https://github.com/TanStack/table) | Headless table state, sorting, filtering, grouping and pagination | Verify current repository LICENSE and exact package version before dependency addition | Candidate for dense academic, finance, library and admin registers after compatibility and bundle review. |
| [Radix UI](https://github.com/radix-ui/primitives) | Accessible headless interaction primitives | Verify current repository LICENSE and exact package version before dependency addition | Candidate for focused accessible controls; avoid introducing duplicate primitives where existing ULMS controls suffice. |

## Acceleration sequence

1. Inventory existing ULMS components and dependencies before adding packages.
2. Selectively adopt accessible primitives for missing interaction patterns (combobox, dialog, popover, date picker, command menu, toast).
3. Standardize form validation, loading, empty, error, permission-denied and conflict states.
4. Standardize searchable, filterable, paginated tables for high-volume institutional records.
5. Keep business-specific workflow state machines and API contracts in ULMS-owned modules.
6. Require attribution and license notices for every copied/adapted source file; retain a dependency and source register.
7. Run frozen-lockfile install, typecheck, production build, tests, PWA checks, dependency review and security analysis for every change.

## Important boundaries

- Never copy an entire LMS frontend merely because its repository is public.
- Do not introduce AGPL code into the proprietary/commercial ULMS distribution without a deliberate legal compatibility decision.
- Do not copy screenshots, brand assets, logos or product identity.
- Do not bypass ULMS tenant isolation, RBAC/ABAC, privileged access controls or audit requirements to accelerate UI work.
- A reusable component or workspace shell is not evidence that a domain workflow is implemented.
- Do not add a dependency solely for a visual improvement if the current stack can support the behavior safely.

## Sources reviewed

- shadcn/ui repository and MIT license: https://github.com/shadcn-ui/ui
- react-admin repository, capabilities and MIT license: https://github.com/marmelab/react-admin
- Refine repository and MIT license: https://github.com/refinedev/refine
- TanStack Query repository and MIT license: https://github.com/TanStack/query
- Radix Primitives repository and MIT license: https://github.com/radix-ui/primitives
- Open edX platform architecture: https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- Open edX frontend platform services: https://github.com/openedx/frontend-platform
- Open edX learning frontend license: https://github.com/edx/frontend-app-learning
- Open edX discussions frontend license: https://github.com/openedx/frontend-app-discussions

This register is a technical screening, not legal advice. Recheck exact license files at the commit/version selected for any reuse.
