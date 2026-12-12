# Admissions workflow open-source research — Phase 159

## Objective

Review public admissions/student-information projects for reusable workflow patterns while preserving ULMS's React/TypeScript/Vite/Tailwind frontend, NestJS/Fastify API, MongoDB-native persistence, trusted tenant context and approved multi-workspace interface.

## Findings and reuse decisions

- Open edX uses modular services and React micro-frontends for learner and staff experiences. This is a useful architectural reference for separating independently developed workspaces behind stable API contracts. The Open edX platform and frontend-platform are AGPL-3.0; do not copy source or introduce those dependencies without legal review.
- Refine is a MIT-licensed headless React framework for CRUD-heavy admin panels and internal tools. Consider only isolated data-provider/resource patterns after dependency and API review; do not replace ULMS's navigation, authorization, tenant context or visual identity.
- TanStack Query is MIT-licensed and provides protocol-agnostic server-state fetching, caching, mutations, pagination and cancellation. Consider incremental adoption only where it reduces duplicated request lifecycle logic without weakening tenant-key scoping or cache invalidation.
- Radix Primitives is MIT-licensed and provides low-level accessible React components intended for incremental adoption. It may help with accessible dialogs, menus and form controls while preserving ULMS design tokens.

## Engineering decision

Public availability does not equal permission to copy. Every candidate requires an exact repository/version/license and transitive dependency review. Do not copy AGPL, non-commercial or unclear-license source into ULMS without legal approval. Prefer reimplementing domain workflows against ULMS APIs and adopting small permissive primitives only when there is measurable value. No third-party admissions source code was copied in this phase.

## Sources

- Open edX architecture: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- Open edX platform: https://github.com/openedx/openedx-platform
- Open edX frontend platform: https://github.com/openedx/frontend-platform
- Refine: https://github.com/refinedev/refine
- TanStack Query: https://github.com/TanStack/query
- Radix Primitives: https://github.com/radix-ui/primitives
