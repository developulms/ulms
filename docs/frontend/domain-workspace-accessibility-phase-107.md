# Domain workspace accessibility and shared UI — Phase 107

## Changes

- Reuse the reconciled shared `PageHeader`, `StatusBadge`, `DashboardGrid` and `MetricCard` primitives in every generic domain workspace.
- Keep the domain-specific scope and status messaging visible; the warning explicitly states that the domain API is not yet connected.
- Add explicit `aria-controls` relationships from each workspace tab to its corresponding tab panel, complementing the existing keyboard arrow/Home/End navigation, selected state and roving tab index.
- Keep module counts sourced from the canonical `MODULE_CATALOG` and preserve the distinction between in-progress and planned work.

## Boundaries

This is a reusable layout and accessibility improvement, not a claim that the generic domain workflows are operational. The API-pending state remains explicit and no fabricated institutional data or simulated writes are introduced.

## Verification

The exact PR head must pass frontend TypeScript, production build/PWA verification, tests, security scans and repository governance before merge.
