# ULMS frontend open-source reuse and licensing register

**Reviewed:** 2026-12-12  
**Target architecture:** React 19, TypeScript, Vite, Tailwind CSS 4, ULMS modular application and existing domain APIs.

## Reuse policy

ULMS may reuse third-party code only after checking the exact repository, version, license, dependency tree, notices, security posture and compatibility with the current stack. Public availability is not permission to copy code. Prefer permissive components and documented integration patterns. Keep ULMS domain workflows, authorization, tenant context, audit semantics and visual product identity in ULMS-owned code.

## Candidates

| Source | Useful capability | License evidence | ULMS decision |
|---|---|---|---|
| [shadcn/ui](https://github.com/shadcn-ui/ui) | Copy-owned React components, accessible patterns, forms, dialogs, tabs and menus | Repository README states MIT | Preferred component-pattern source. Audit each copied file and its underlying Radix/Base UI dependencies. Adopt selectively; do not wholesale replace existing ULMS primitives. |
| [Open edX frontend-platform](https://github.com/openedx/frontend-platform) | Micro-frontend platform patterns for authentication clients, analytics, logging, internationalization and app initialization | Open edX repository ecosystem generally uses AGPLv3; verify each repository's LICENSE before any reuse | Architecture reference only unless legal review explicitly approves AGPL obligations. Do not copy code into ULMS by default. |
| [Open edX frontend-app-learning](https://github.com/openedx/frontend-app-learning) | Mature course learning UX and learning workflow patterns | Repository metadata identifies AGPLv3 | Workflow and UX reference only by default; no source copying without legal approval. |
| [Open edX frontend-app-discussions](https://github.com/openedx/frontend-app-discussions) | Discussion/forum UX and feature organization | Repository README identifies AGPLv3 | Workflow and UX reference only by default; no source copying without legal approval. |
| [TanStack Table](https://github.com/TanStack/table) | Headless table state, sorting, filtering, grouping and pagination | Verify current repository LICENSE and exact package version before dependency addition | Candidate for dense academic, finance, library and admin registers after compatibility and bundle review. |
| [Radix UI](https://github.com/radix-ui/primitives) | Accessible headless interaction primitives | Verify current repository LICENSE and exact package version before dependency addition | Candidate for focused accessible controls; avoid introducing duplicate primitives where existing ULMS controls suffice. |
| [React Router](https://github.com/remix-run/react-router) | Declarative/Data/Framework routing, nested routes, route loaders/actions, pending UI and lazy route modules | Repository LICENSE is MIT | Candidate for gradual URL-backed route architecture if the current custom view router becomes a constraint. Data loaders run independently/parallel; every protected server endpoint must still authenticate and authorize itself. A parent route guard is not tenant or ABAC enforcement. Evaluate current app route and PWA deployment compatibility before adopting. |
| [TanStack Query](https://github.com/TanStack/query) | Server-state caching, refetching, pagination/infinite queries, mutations, cancellation and background synchronization | Repository LICENSE is MIT | Strong candidate for standardizing API query/mutation lifecycle after auditing current request hooks, tenant-switch cache invalidation and request cancellation. Do not introduce duplicate caching layers or retain data across tenant boundaries. |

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
- Open edX platform architecture: https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- Open edX frontend platform services: https://github.com/openedx/frontend-platform
- Open edX learning frontend license: https://github.com/edx/frontend-app-learning
- Open edX discussions frontend license: https://github.com/openedx/frontend-app-discussions
- React Router repository and MIT license: https://github.com/remix-run/react-router/blob/main/LICENSE.md
- React Router route modes: https://reactrouter.com/start/modes
- React Router data loading: https://reactrouter.com/start/framework/data-loading
- TanStack Query repository and MIT license: https://github.com/TanStack/query/blob/main/LICENSE
- TanStack Query React queries: https://tanstack.com/query/latest/docs/framework/react/guides/queries

This register is a technical screening, not legal advice. Recheck exact license files at the commit/version selected for any reuse.

## Additional research update — 2026-12-12

The current official Open edX platform documentation confirms that its frontend is React-based and split across multiple applications, but the Open edX frontend proposal glossary states that the older independently deployed MFE architecture has been superseded by a composable architecture. Treat Open edX as a source of domain-workflow research and architectural lessons, not as a mandate to reproduce its older MFE deployment topology. Its platform/frontend repositories remain AGPL-licensed; no AGPL source is imported into ULMS without a deliberate legal review.

Additional permissive candidates reviewed:

| Source | Useful capability | License evidence | ULMS decision |
|---|---|---|---|
| [React-admin](https://github.com/marmelab/react-admin) | React/TypeScript REST and GraphQL admin framework, data providers, auth integration, forms, datagrids and CRUD | Repository/npm package states MIT | Reuse selected patterns or isolated components only after dependency and design review. Do not replace the ULMS shell or institutional workflows with a generic admin framework. |
| [Refine](https://github.com/refinedev/refine) | Headless React framework for CRUD-heavy admin panels, access control, routing, data providers and mutations | Repository states MIT | Candidate for selectively accelerating generic CRUD surfaces; assess overlap with current ULMS request layer and tenant-aware cache invalidation before adoption. |
| [TanStack Query](https://github.com/TanStack/query) | Server-state caching, mutations, pagination, cancellation and refetching | Repository LICENSE states MIT | Candidate to standardize query/mutation behavior, provided tenant changes clear or partition cached data and authorization remains server-enforced. |
| [TanStack Virtual](https://github.com/TanStack/virtual) | Virtualized long lists and data grids | Repository metadata states MIT | Candidate for large student, enrollment, finance and audit registers after performance and accessibility review. |

### Updated implementation guidance

- Prefer adopting individual MIT-licensed primitives or data-layer utilities over copying whole LMS applications. Preserve the ULMS multi-card, multi-tab workspace identity and domain-specific workflows.
- A generic CRUD framework cannot implement registrar rules, enrollment eligibility, grading governance, fee accounting, library circulation, identity provisioning or platform-level MAC controls without ULMS-owned contracts and services.
- For every imported package or copied source file, record the exact version/commit, license text, attribution obligations, transitive licenses, security findings and the specific ULMS module using it.
- Recheck package licenses at the exact version resolved by the lockfile. Repository-level license labels are screening evidence, not a substitute for dependency-level compliance.
