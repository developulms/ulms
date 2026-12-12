# Recovered repository and frontend reconciliation — 2026-12-12

## Purpose

Record a reproducible comparison of the active development repository and the recovered original repository, with particular attention to frontend parity, lost regression coverage, documentation preservation and safe reuse. This is an audit baseline, not a claim that the frontend is complete.

## Compared repositories

- Active development repository: https://github.com/developulms/ulms
- Recovered original repository: https://github.com/helloinnovators4/ulms
- Compared default branch: `main` in both repositories.
- Active tree SHA: `5ebf8a7efc705e2e8fb9a96fefc6449a0dda57eb`.
- Recovered tree SHA: `5b2d5eefdd3fe52c89bf89f2b0048d245ad63b11`.
- Comparison date: 2026-12-12.

The comparison uses Git tree paths and blob SHAs. A path absent from the active tree is classified as a reconciliation candidate, not automatically as a regression: later work may have superseded it or moved its responsibility.

## Snapshot results

| Measure | Active development | Recovered original |
|---|---:|---:|
| Tree entries (files and directories) | 533 | 392 |
| Blob/file entries | 487 | 374 |
| Frontend files under apps/web | 162 | 32 |
| Documentation files under current lowercase docs / legacy uppercase DOCS | 99 | 178 |

Across the recovered repository's 374 blobs:
- 27 paths exist in both repositories with different blob SHAs.
- 345 recovered-repository blob paths do not have an exact path match in the active repository.
- The active repository has substantially more frontend files, so the counts do not imply that the recovered frontend is more complete.
- Documentation path matching is case-sensitive and the repositories use different documentation layouts. The 178 legacy documents require semantic/title/requirement-level mapping to the current 99 documents; these counts must not be interpreted as 79 confirmed missing documents.

## Frontend parity review

The active frontend already includes a much broader implementation than the original 32-file frontend snapshot. Its current React/Vite workspace contains dedicated academic, admissions, curriculum, course-offering, enrollment, faculty, Gradebook, student-results, institutional-resource, device, MAC, MAD, role-workspace, tenant-demo-fixture and module-catalogue areas, plus contract modules and automated tests.

### Original frontend files absent by exact path in the active tree

These 12 files were found in the recovered repository and have no exact path match in the active repository:

1. `apps/web/src/App.spec.tsx`
2. `apps/web/src/GradebookWorkspace.test.tsx`
3. `apps/web/src/MacAuthorizationPolicyConsole.test.tsx`
4. `apps/web/src/MacDemoDataConsole.test.tsx`
5. `apps/web/src/MadOperationsOverview.test.tsx`
6. `apps/web/src/PlannedWorkspace.tsx`
7. `apps/web/src/StudentReleasedResultsWorkspace.test.tsx`
8. `apps/web/src/TenantDemoFixtureConsumer.test.tsx`
9. `apps/web/src/WorkspaceNavigation.tsx`
10. `apps/web/src/auth/OidcSessionProvider.test.tsx`
11. `apps/web/src/auth/OidcSessionProvider.tsx`
12. `apps/web/src/ui/Primitives.spec.tsx`

Required disposition:
- Review the original OIDC provider against the active `auth-client.ts`, sign-in callback and token-validation implementation. Do not reintroduce a second competing session owner. Recover missing security tests or equivalent assertions into the active authentication architecture.
- Review original workspace navigation against `workspace-navigation.mjs`, `workspace-navigation.d.mts`, the current App shell and role-workspace routing. Preserve unique navigation semantics, but do not add a duplicate navigation implementation.
- Port test intent and meaningful assertions from Gradebook, MAC, MAD, results, tenant fixtures and primitives into tests compatible with the current workspace. Tests must verify behavior, tenant boundaries, authorization and honest API capability states.
- Review PlannedWorkspace for missing user journeys and ensure planned destinations do not falsely present as operational.
- Record each file's disposition (ported, superseded with evidence, or intentionally retired) in the reconciliation register.

### Frontend paths with changed blob content

18 original frontend paths exist in both trees but have different content:

- `apps/web/.env.example`
- `apps/web/index.html`
- `apps/web/package.json`
- `apps/web/public/ulms-icon.svg`
- `apps/web/scripts/verify-pwa-build.mjs`
- `apps/web/src/App.tsx`
- `apps/web/src/GradebookWorkspace.tsx`
- `apps/web/src/MacAuthorizationPolicyConsole.tsx`
- `apps/web/src/MacDemoDataConsole.tsx`
- `apps/web/src/MacPlatformAuditConsole.tsx`
- `apps/web/src/MadOperationsOverview.tsx`
- `apps/web/src/PwaUpdatePrompt.tsx`
- `apps/web/src/StudentReleasedResultsWorkspace.tsx`
- `apps/web/src/TenantDemoFixtureConsumer.tsx`
- `apps/web/src/main.tsx`
- `apps/web/src/styles.css`
- `apps/web/tsconfig.json`
- `apps/web/vite.config.ts`

These are review candidates, not automatic rollback candidates. The active versions must remain authoritative unless a specific missing requirement or regression is demonstrated.

## Product and architecture guardrails

All recovered and newly sourced frontend work must preserve:
- React + TypeScript + Vite + Tailwind CSS, responsive web and PWA.
- The approved clean, professional, modular, multi-card and multi-tabbed ULMS design.
- The 91-module atomic catalogue and honest status distinctions between planned, in progress, implemented and verified.
- Dedicated Student, Faculty, Academic Administration, University Management and Platform Operations workspaces.
- MAC as the privileged platform configuration/control plane and MAD as operational visibility.
- Shared authorization, trusted tenant context, audit and tenant isolation; UI visibility is never an authorization boundary.
- MongoDB-native APIs and tenant-scoped data contracts; never fabricate successful persistence with local mock state.
- Offline/device behavior only where durable synchronization and conflict handling are actually implemented.
- MAC-controlled synthetic demo data isolated to non-production environments.

## Open-source reuse policy

Research targets include:
- shadcn/ui (MIT): selectively copy and adapt accessible React/Tailwind components into the ULMS-owned design system. Preserve applicable license notices and review dependency/transitive licenses.
- Open edX: study its React micro-frontend boundaries and learning workflows; adapt patterns and contracts rather than importing its Python/Django application architecture.
- Moodle: use as a workflow and capability reference. Review GPL obligations and compatibility with ULMS distribution before copying any code. Prefer independently implemented behavior descriptions where licensing is uncertain.

No public repository should be bulk-copied into ULMS merely because it is available. For every incorporated code artifact, record source URL, exact commit/release, license, notices, modified files, dependencies and security review. Reject code with unclear provenance or incompatible licensing.

## Required completion sequence

1. Build a full semantic mapping of all 178 legacy documents to the current `docs/` tree; preserve source IDs, acceptance criteria, diagrams and superseded history. Resolve the legacy uppercase `DOCS/` versus current lowercase `docs/` structure explicitly.
2. Finish the 12-file frontend disposition register and port missing high-value test coverage.
3. Audit every route and the 91-module coverage matrix against implemented UI, API endpoint, authorization policy, tenant scope, audit evidence, tests, loading/empty/error/unauthorized states and documentation.
4. Prioritize functional end-to-end workflows: identity and role-aware entry; admissions; student records/enrollment; academic structure and calendar; course offering and curriculum; teaching/learning content; assessment and Gradebook; moderation and results release; transcripts; staff/faculty; finance; library; communications; reporting; records; integrations; devices/offline; MAC and MAD.
5. Verify responsive behavior, accessibility, keyboard navigation, browser history/deep links, PWA install/update/offline boundaries, API contract validation, stale-request protection and tenant switching.
6. Run exact-head CI: frozen-lockfile install, typecheck, production build, PWA verification, full tests, CodeQL, dependency review and repository governance. Run browser-level end-to-end checks for critical user journeys where CI infrastructure supports them.
7. Update the roadmap, module catalogue status, coverage matrix and relevant `docs/` deliverables in the same change as implementation. Do not mark a module complete until its acceptance criteria and verification evidence pass.

## Current verification boundary

This document records repository tree inspection and source research only. It does not claim that a local build, browser test, production deployment, every frontend workflow or every legacy-document migration has been completed. GitHub Actions results must be checked against the exact commit under review before reporting verification.

## External references

- https://github.com/shadcn-ui/ui
- https://ui.shadcn.com/docs
- https://github.com/openedx/openedx-platform
- https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- https://github.com/moodle/moodle
- https://docs.moodle.org/dev/Moodle_architecture
