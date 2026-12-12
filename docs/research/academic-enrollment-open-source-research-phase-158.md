# Open-source academic enrolment research — Phase 158

## Research objective

Identify reusable academic registration, enrolment and student-information patterns that can shorten ULMS delivery without importing incompatible persistence, unsafe demo behavior or unclear licensing obligations.

## Reviewed public projects

| Project | Relevant patterns | Compatibility and reuse decision |
|---|---|---|
| Sepehr academic timetable management | NestJS/TypeScript domain services, registration transactions, waitlists, prerequisite checks, degree audits, capacity allocation, timetable optimization, durable outbox and worker boundaries | Useful architecture reference. Its authoritative data model is PostgreSQL/Prisma with Redis/BullMQ and a Python solver, so its persistence and service code are not drop-in for MongoDB-native ULMS. No code copied pending exact license/dependency review. |
| Horizon Student Information System | Registration windows, waitlists, prerequisites, grade locks, appeals, concurrency guards, student/advisor/admin workflows and CI/API/browser testing | Useful acceptance-criteria reference. Its PostgreSQL/Prisma model and Next.js frontend differ from ULMS. No code copied. |
| Maktab Student Information System | React/TypeScript, Tailwind, role-based student information screens and a Flask/Supabase backend | UI and domain reference only. The repository description points to a LICENSE file but does not state a clear reuse license in the reviewed page; do not copy until the actual license is confirmed. |
| Student Application Portal (MERN) | Application intake, degree-course selection, CRUD and role-separated admin/applicant interfaces | Describes itself as educational/non-commercial use. Not suitable for direct product reuse without explicit license clarification and legal approval. |
| CampusCore (School ERP) | Student, staff, attendance, fees, reporting and modular feature organization | AGPL-3.0 and .NET/PostgreSQL backend; architectural reference only, no source reuse absent legal approval and a compatible integration plan. |
| Velora college application planner | Application planning, privacy-oriented UX, offline-first/local state and MIT-licensed Svelte/Tauri implementation | MIT permits reuse subject to license notice, but its localStorage-only/no-auth architecture and Svelte stack do not satisfy ULMS's tenant-scoped authoritative server workflows. Reuse only isolated generic UI patterns if separately audited; no source copied. |

| Open edX frontend platform and MFEs | Independently deployable React micro-frontends, stable API boundaries, shared authentication/configuration/i18n/logging/analytics services | Strong architectural reference for separating large university workspaces while preserving a shared platform contract. The Open edX platform and frontend-platform repositories are AGPL-3.0; do not copy source or add dependencies without legal approval. Reimplement compatible patterns in ULMS-owned code. |
| Refine | Headless React framework for CRUD-heavy admin panels, dashboards and internal tools; MIT | Candidate for selectively adopting isolated data-provider or resource patterns after dependency/API and design-system audit. Do not replace ULMS routing, tenant context, authorization or workspace shell wholesale. |
| TanStack Query | Protocol-agnostic server-state fetching, caching, pagination, mutations and cancellation; MIT | Candidate for a measured server-state integration where it reduces duplicated request lifecycle code. First assess current query/cache utilities and package footprint; no automatic migration. |
| Radix Primitives | Low-level accessible React UI primitives designed for incremental adoption; MIT | Candidate for accessibility-critical controls while retaining ULMS visual tokens and approved multi-card/multi-tab interface. Adopt only where existing primitives are insufficient. |

## ULMS decisions

- Keep MongoDB as the authoritative academic store. Do not transplant PostgreSQL/Prisma schemas, row-locking SQL or database-specific code.
- Translate useful workflows into MongoDB transactions, unique partial indexes, optimistic concurrency, trusted tenant context and the existing transactional outbox.
- Treat browser state as presentation only. Admission and enrolment eligibility, capacity, prerequisites, registration windows, identity links and withdrawal decisions must be server-authoritative.
- Do not copy AGPL or educational/non-commercial code into the ULMS product without explicit legal review.
- Preserve the approved ULMS React/TypeScript/Vite/Tailwind design system and existing responsive multi-workspace navigation.
- Phase 158 implements only active-offering registration, duplicate protection and reasoned withdrawal. Waitlists, prerequisites, capacity, programme/cohort eligibility, fee holds, timetable conflicts and admissions remain future acceptance criteria.

## Source links

- Sepehr: https://github.com/ildrm/sepehr-academic-timetable-management
- Horizon: https://github.com/YihengLi-1/horizon
- Maktab: https://github.com/keaneph/Maktab
- Student Application Portal: https://github.com/PixelsDuster/student-application-portal
- CampusCore: https://github.com/campuscore-app/campuscore
- Velora: https://github.com/get-velora/velora
- Open edX platform architecture: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- Open edX frontend platform: https://github.com/openedx/frontend-platform
- Refine: https://github.com/refinedev/refine
- TanStack Query: https://github.com/TanStack/query
- Radix Primitives: https://github.com/radix-ui/primitives
