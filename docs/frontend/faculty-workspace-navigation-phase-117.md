Faculty workspace navigation — Phase 117 (capability reconciliation)

## Scope

Replace the generic faculty-role landing page with a dedicated faculty workspace that groups teaching/assessment and academic responsibilities. The dashboard routes to API-backed Gradebook, academic calendar, academic organization and course/offering workspaces, plus explicitly labelled domain workspace foundations.

## Capability accuracy

- Gradebook, academic calendars, academic organizations and courses/course offerings are marked as API-backed entry points.
- The courses destination resolves to the authenticated `CourseOfferingWorkspace`, which uses the shared tenant-aware API request function. The application navigation also marks this destination as API-backed.
- Learning spaces, student records, transcripts and communications remain clearly marked as workspace foundations pending their end-to-end domain APIs.
- The assessment shortcut is an entry point to Gradebook; it does not imply a separate submissions/marking workflow has been completed.
- Navigation is not an authorization grant. Each destination retains its own tenant and server-side permission checks.
- No fabricated course, learner, marking, attendance or workload metrics are displayed.

## Accessibility and responsive behavior

- Uses semantic sections, labelled headings and native keyboard-operable buttons.
- Reuses the responsive workspace shortcut grid, which collapses to two columns and then one column on smaller screens.
- Capability labels communicate implementation state in text, not color alone.

## Verification

The faculty navigation model has dependency-free route uniqueness and capability-state tests, including a regression assertion that the courses destination is routed to the authenticated API-backed course/offering workspace. Require exact-head typecheck, production/PWA build, full test suite, CodeQL, dependency review and governance before merge.
