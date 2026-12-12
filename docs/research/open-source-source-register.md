# ULMS open-source source register and reuse assessment

**Research date:** 2026-12-12  
**Owner:** ULMS repository documentation  
**Purpose:** identify reusable open-source implementation accelerators while preserving ULMS's approved architecture, visual design, security model and licensing obligations.

## Decision principles

1. Open-source code is an accelerator, not proof that it is compatible with ULMS.
2. Prefer small MIT-licensed React/TypeScript libraries when a measured gap exists.
3. Use mature LMS/ERP repositories to derive workflows, edge cases, state transitions and acceptance criteria. Do not copy their entire application architecture.
4. Keep ULMS-owned API contracts, NestJS/Fastify services, MongoDB-native persistence, trusted tenant context, RBAC/ABAC, audit and transactional outbox.
5. Every adopted dependency or copied component must have an exact upstream URL and release/commit, package version, licence, notices, transitive dependency review, local owner and regression tests recorded.
6. This is engineering research, not legal advice. A repository-level licence badge does not prove that every asset, font, file, generated artifact or dependency has the same licence.

## Candidate sources

| Project | Upstream | Verified licence / character | Recommended ULMS use | Do not do |
|---|---|---|---|---|
| TanStack Table | https://github.com/TanStack/table | MIT; headless TypeScript table/datagrid primitives | Evaluate for complex institutional registers: student lists, gradebook rosters, staff, finance, library and records. | Do not introduce it where current tables are adequate; do not assume accessibility is automatic in a headless table. |
| Radix Primitives | https://github.com/radix-ui/primitives | MIT; low-level accessible React interaction primitives | Evaluate dialogs, menus, tabs, popovers, select and focus management where current controls have gaps. | Do not replace the ULMS design system or install every primitive by default. |
| shadcn/ui | https://github.com/shadcn-ui/ui | MIT; composable component source intended to be customized | Borrow/adapt individual components that match the approved ULMS look; retain local ownership and notices. | Do not run broad initialization/preset commands that overwrite Tailwind tokens, global CSS or the approved interface. |
| React Hook Form | https://github.com/react-hook-form/react-hook-form | MIT; React form-state and validation library | Evaluate for complex admissions, finance, staff and multi-step administration forms. | Do not duplicate validation logic inconsistently; server-side validation remains authoritative. |
| Zod | https://github.com/colinhacks/zod | MIT; TypeScript-oriented runtime schema validation | Evaluate for typed request/response boundary validation and shared schemas where it reduces duplicated hand-written guards. | Never treat client schema validation as authorization, tenant isolation or trusted business validation. |
| react-admin | https://github.com/marmelab/react-admin | MIT; React/TypeScript REST/GraphQL admin framework; Material Design ecosystem | Use as a workflow/reference implementation for data-provider patterns, filters, forms, relationships, pagination and permission-aware admin UX. Evaluate individual patterns or narrow integration only. | Do not replace the approved multi-card/tabbed ULMS UI with a second Material Design application shell. |
| Open edX frontend platform and MFEs | https://github.com/openedx/frontend-platform ; https://github.com/openedx/frontend-app-learning ; https://github.com/openedx/frontend-template-application | AGPL-3.0 is declared by the referenced frontend repositories; React micro-frontend ecosystem with shared authentication, logging, analytics and configuration patterns. | Use as an architecture and learning-workflow reference; independently implement compatible patterns under ULMS-owned contracts. Consider code reuse only after an explicit legal/architecture decision. | Do not copy AGPL source into ULMS or adopt the Open edX backend/platform wholesale without evaluating licence and Django integration impact. |
| Frappe Education | https://github.com/frappe/education ; https://docs.frappe.io/education/introduction | The repository license.txt says GNU GPL V3 and education/hooks.py sets app_license = "GNU GPL V3"; the Frappe product page currently displays an AGPL-3.0 badge, so the upstream public signals conflict. Treat as GPL-3.0-or-AGPL-3.0 unresolved until maintainers confirm the governing licence. Frappe/ERPNext framework; student/teacher, admissions, courses, fees, scheduling, attendance and portal workflows. | Mine workflow coverage, roles, data lifecycle and acceptance criteria for university administration. | Do not transplant Frappe/Vue/Python components into React/NestJS/MongoDB or copy GPL code without a deliberate licence decision. |
| Moodle | https://github.com/moodle/moodle | GPL-3.0; mature PHP LMS and plugin ecosystem. | Reference learning activities, course delivery, assessment, gradebook and plugin lifecycle requirements. | Do not transplant the PHP platform or assume Moodle plugin code can be copied into ULMS's separate stack. |
| Canvas LMS | https://github.com/instructure/canvas-lms | AGPL-3.0, confirmed in the repository README and LICENSE; large institutional LMS with mature course, assignment, gradebook and learning workflows. | Use as a requirements, workflow and edge-case reference for learning, assessment, grading and student/teacher UX. | Do not copy AGPL source into ULMS without a deliberate legal and distribution decision; its Ruby/Rails platform is not a drop-in React/NestJS/MongoDB frontend. |

## Evidence-backed findings

- Open edX uses React micro-frontends and a shared frontend platform for common services. Its published frontend template and frontend app repositories declare AGPLv3. This is valuable architectural research, but not a low-friction source-code transplant for ULMS.
- Frappe Education covers education-management workflows beyond course delivery: student/teacher management, admissions, fees, scheduling, attendance and student self-service. Its Frappe/ERPNext/Vue-oriented ecosystem differs from ULMS.
- Moodle is a large, mature LMS with a GPL-3.0 repository and PHP platform architecture. It is a useful requirements and workflow reference, not a compatible replacement for the React/NestJS/MongoDB product.
- react-admin provides reusable REST/GraphQL data-driven admin patterns and is MIT-licensed, but its Material Design ecosystem may conflict with the approved ULMS UI if adopted as a wholesale framework.
- TanStack Table, Radix Primitives, shadcn/ui, React Hook Form and Zod all have public MIT licence evidence in their upstream repositories. Each still needs version-specific and transitive dependency review before adoption.

## Adoption scorecard (apply per candidate)

Before adding any package or copied source, record:
- Concrete ULMS gap and target module(s).
- Upstream URL, exact version/tag/commit and retrieval date.
- Exact licence file and applicable notices; scan all transitive package licences.
- Runtime, peer and transitive dependencies; compatibility with React 19, TypeScript, Vite and Tailwind 4.
- Bundle-size and performance impact.
- Accessibility evidence (keyboard, focus, labels, screen-reader announcements, contrast and reduced motion).
- Security advisories, maintainer activity, release cadence and support status.
- Tenant data handling, SSR/browser assumptions and API integration behavior.
- Local adapter/owner, tests, docs and rollback plan.
- Approval decision: adopt, adapt internally, reference only or reject.

## ULMS non-negotiable reuse boundaries

- Preserve React + TypeScript + Vite + Tailwind, NestJS + Fastify and MongoDB-native architecture.
- Preserve the approved clean, professional, modular, multi-card, multi-tabbed responsive web/PWA design.
- Keep MAC (Master Admin Console) as privileged platform control plane and MAD (Master Admin Dashboard) as operational visibility. Neither can be replaced by a generic admin framework.
- Derive tenant and actor from trusted authenticated server context. Never trust a browser-supplied tenant ID, role, permission or organization boundary.
- Keep server-side RBAC/ABAC, MFA, privileged access, audit, concurrency and domain validation authoritative.
- Do not fabricate institutional data or pretend a request succeeded. MAC must govern synthetic demo data; no production demo seeding.
- Keep offline business mutations disabled until durable synchronization, replay protection, tenant/user isolation, expiry, revocation and conflict resolution are implemented and tested.
- Do not copy source code without preserving required copyright/license notices and recording modifications.

## Current repository delivery checkpoint — 2026-12-12

- PR #291 merged: academic calendar scheduled-term cancellation and historical draft restoration (066fc1889f9ef5dd9bb30bd24ceb65b3a2468de1).
- PR #292 merged: initial research plan and source shortlist.
- PR #293 merged: guarded Gradebook assessment submission (ab75d70fbdaf68dac2097fdda22c6de74e5199e0).
- Gradebook submission is now real and API-backed. It requires a complete valid score register for every active enrollment, rejects empty/incomplete/oversized rosters, uses a MongoDB transaction and outbox event, and prevents further score writes after submission.
- Independent moderation, rejected-work reopening, grading schemes, deterministic results, immutable snapshots, controlled publication/revocation and student result history remain unfinished.
- Canonical scope remains 91 modules / 16 workstreams. Module completion accounting is not increased merely because a partial workflow has been delivered. Refer to docs/modules/README.md and docs/frontend/91-module-frontend-coverage-matrix.md for current evidence.

## Source links checked during this research

- Open edX micro-frontends overview: https://openedx.atlassian.net/wiki/spaces/FEDX/pages/2629829454/Micro+Frontend+MFE+Onboarding
- Open edX frontend template and licence: https://github.com/openedx/frontend-template-application
- Open edX learning frontend and licence: https://github.com/openedx/frontend-app-learning
- Frappe Education feature overview: https://docs.frappe.io/education/introduction
- Frappe Education public repository: https://github.com/frappe/education
- Moodle repository and GPL-3.0 label: https://github.com/moodle/moodle
- react-admin repository and MIT label: https://github.com/marmelab/react-admin
- TanStack Table MIT licence: https://github.com/TanStack/table/blob/main/LICENSE
- Radix Primitives MIT licence: https://github.com/radix-ui/primitives/blob/main/LICENSE
- shadcn/ui MIT licence: https://github.com/shadcn-ui/ui/blob/main/LICENSE.md
- React Hook Form MIT licence: https://github.com/react-hook-form/react-hook-form
- Zod MIT licence: https://github.com/colinhacks/zod/blob/main/LICENSE


## Additional licence verification — 2026-12-12

### Frappe Education licence discrepancy

The Frappe Education upstream repository's license.txt states "License: GNU GPL V3", and its education/hooks.py declares app_license = "GNU GPL V3". The Frappe product page currently labels Education as AGPL-3.0. These public signals do not agree. ULMS records this as unresolved rather than selecting the more permissive interpretation. Do not copy or adapt Frappe Education source until the upstream maintainers clarify the controlling licence for the exact release and files.

- Repository licence file: https://github.com/frappe/education/blob/develop/license.txt
- Application metadata: https://github.com/frappe/education/blob/develop/education/hooks.py
- Product page: https://frappe.io/education

### Canvas LMS

Canvas LMS is a useful additional learning workflow reference. Its upstream README identifies AGPLv3 and its LICENSE contains the GNU Affero General Public License version 3. Treat Canvas as reference-only for course delivery, assignments, gradebook and institutional learning workflows unless a separate legal review approves reuse.

- Repository: https://github.com/instructure/canvas-lms
- README: https://github.com/instructure/canvas-lms/blob/master/README.md
- Licence: https://github.com/instructure/canvas-lms/blob/master/LICENSE

The additional research does not authorize wholesale framework adoption or source copying. The existing per-dependency adoption scorecard and ULMS security/design guardrails continue to apply.


## Additional upstream verification — 2026-12-12

| Project | Upstream evidence | License/status checked | ULMS use decision and safeguards |
|---|---|---|---|
| TanStack Query | https://github.com/TanStack/query and https://github.com/TanStack/query/releases | GitHub identifies MIT; release history shows React Query 5.108.7 in the 2026-12-08 release. | Candidate for shared server-state cache, mutations, pagination and background refresh. Before adoption, audit compatibility with the current React version and API client; namespace/clear every cache by authenticated session and trusted tenant; clear on logout, tenant switch and authorization changes. |
| TanStack Table | https://github.com/TanStack/table | GitHub identifies MIT; current React package metadata identifies MIT and React peer support. | Candidate for large student, roster, finance, staff, library and audit registers. Headless primitives require ULMS-owned accessible markup, keyboard behavior and responsive presentation. |
| TanStack Form | https://github.com/TanStack/form | GitHub identifies MIT. | Candidate for complex admissions, finance, HR and privileged configuration forms; retain server-side validation and existing ULMS visual language. |
| TanStack Virtual | https://github.com/TanStack/virtual | GitHub identifies MIT. | Candidate for measured large lists only; test keyboard navigation, focus restoration, screen readers and variable-height rows. |
| Open edX frontend-platform | https://github.com/openedx/frontend-platform | Public upstream project; its architecture documents React micro-frontends and shared auth, analytics, logging and i18n services. | Architecture reference only. Do not import its platform layer wholesale: it is designed for the Open edX ecosystem and its backend/platform assumptions differ from ULMS. |

No new runtime dependency was added as a result of this research. A candidate is not approved for adoption until exact version, peer dependencies, transitive license/security, maintenance, bundle impact, accessibility and tenant/session isolation are reviewed.


## Source links verified directly on 2026-12-12

| Source | Verified finding | ULMS decision |
|---|---|---|
| [TanStack Query releases](https://github.com/TanStack/query/releases) and [npm package](https://www.npmjs.com/package/@tanstack/react-query) | React Query 5.108.7 was published 2026-12-08; upstream release notes include query-core notification scheduling fix. The package page identifies MIT licensing and cursor-pagination, request cancellation, caching and mutation capabilities. | Strong candidate for a shared API server-state layer. Pin a reviewed version, ensure tenant/session cache keys, clear on tenant switch/logout, and avoid persisting privileged data across identities. |
| [TanStack Query license](https://github.com/TanStack/query/blob/main/LICENSE) | MIT license requires preserving copyright and license notices. | Retain license notices in the dependency/license inventory. |
| [TanStack Table](https://github.com/TanStack/table) and [React package metadata](https://github.com/TanStack/table/blob/main/packages/react-table/package.json) | Headless React datagrid primitives; current package metadata identifies MIT and React peer dependency >=18. | Candidate for roster, gradebook, finance, staff, library and audit tables; keep ULMS-owned semantic markup, design system, keyboard support and responsive layout. Check exact version against the repo's React/Node versions before installation. |
| [TanStack Form](https://github.com/TanStack/form) | Headless, type-safe form state, asynchronous validation and modular React adapter; upstream identifies MIT. | Candidate for complex admissions, finance, HR and MAC forms; do not replace server-side validation or the existing ULMS visual language. |
| [TanStack Virtual](https://github.com/TanStack/virtual) | Headless virtualization for long lists, grids and tables; upstream identifies MIT and retains full markup/style control. | Candidate only for measured large lists. Validate screen-reader behavior, focus restoration, keyboard navigation and variable row heights. |
| [Open edX frontend-platform](https://github.com/openedx/frontend-platform) | Provides shared analytics, logging, authenticated API client, i18n and application initialization for Open edX micro-frontends. | Architecture reference; do not import the platform package wholesale because ULMS has its own identity, tenant and NestJS API contracts. |
| [Open edX platform overview](https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html) | Open edX uses multiple React micro-frontends, with Django-based backend services for most of the platform. | Reuse the micro-frontend/domain separation pattern conceptually, not the backend stack. |
| [Frappe Education](https://github.com/frappe/education) | Covers student/teacher, admissions, fees, scheduling, exams and student portal workflows; built on Frappe/ERPNext with a Vue-based UI. | Use as workflow reference only. Do not copy its framework or introduce a second UI stack into ULMS. |

**Dependency decision:** no new runtime dependency was added during this research. Adopt libraries incrementally only after checking exact package version, peer dependencies, transitive licenses, security advisories, bundle impact, accessibility and tenant/session isolation. The MIT license of an upstream repository does not waive notice obligations.
