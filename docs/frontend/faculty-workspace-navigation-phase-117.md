# Faculty workspace navigation — Phase 117

## Scope

Replace the generic faculty-role landing page with a dedicated faculty workspace that groups teaching/assessment and academic responsibilities. The dashboard routes to the current Gradebook, academic calendar and academic organization API-backed entry points, plus existing domain workspace foundations.

## Capability accuracy

- Gradebook, academic calendars and academic organizations are marked as API-backed entry points.
- Learning spaces, assessment, courses, student records, transcripts and communications remain clearly marked as workspace foundations pending their domain APIs.
- Navigation is not an authorization grant. Each destination retains its own tenant and server-side permission checks.
- No fabricated course, learner, marking, attendance or workload metrics are displayed.

## Accessibility and responsive behavior

- Uses semantic sections, labelled headings and native keyboard-operable buttons.
- Reuses the responsive workspace shortcut grid, which collapses to two columns and then one column on smaller screens.
- Capability labels communicate implementation state in text, not color alone.

## Verification

The faculty navigation model has dependency-free route uniqueness and capability-state tests. Require exact-head typecheck, production/PWA build, full test suite, CodeQL, dependency review and governance before merge.
