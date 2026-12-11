# Dedicated academic administration, university management and platform operations workspaces — Phase 118

## Scope

Replace three generic role landing pages with dedicated, grouped navigation:

- **Academic administration:** academic governance, calendars, organization hierarchy, curriculum, admissions, enrolment, Gradebook, records and timetabling.
- **University management:** institutional performance, quality, research, people, finance, facilities and communications.
- **Platform operations:** MAC demo data, MAC environment, authorization policies, platform audit and MAD operations, alongside the wider platform ecosystem.

## Capability states

- Academic calendars, academic organizations and Gradebook are marked as connected entry points.
- MAC demo data, MAC environment, authorization policy, audit and MAD console interfaces are delivered, but their platform API routes are not present in the current `services/api` tree; the role workspace therefore marks them `Console UI present · platform API pending`, not connected.
- Other destinations remain explicitly identified as workspace foundations pending their domain APIs.
- No fabricated operational metrics or fake workflows are displayed.
- Each destination retains its own tenant and server-side authorization boundary.

## Accessibility and responsive behavior

Semantic labelled sections and native keyboard-operable shortcut buttons reuse the responsive workspace grid. Capability status is communicated in text as well as color.

## Verification

The role navigation model has dependency-free tests for route uniqueness, connected capability declarations and unknown-role behavior. Require exact-head typecheck, production/PWA build, full test suite, CodeQL, dependency review and governance before merge.
