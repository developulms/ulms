# Gradebook workflow navigation and capability states — Phase 115

## Recovered workflow coverage

The recovered original Gradebook included workflows beyond the active assessment-definition API. The active screen now gives these requirements explicit first-class tabs instead of hiding them in a lifecycle disclaimer.

| Tab | Scope | Current status |
|---|---|---|
| Assessments | Tenant-scoped assessment list, draft creation and opening | Connected |
| Roster & scores | Active enrolments, separately authorized student identity projection, draft score entry | API pending |
| Moderation | Submission, independent approve/reject, publication and reopening | API pending |
| Grading schemes | Versioned institutional scales, activation and retirement | API pending |
| Results & releases | Weighted calculations, immutable snapshots, student academic history, release/supersede/revoke decisions | Staff APIs pending; student self-service released history exists separately |

## Interaction and accessibility

- Workflow tabs use the tablist/tab/tabpanel roles and explicit labelled controls.
- aria-selected, aria-controls, panel IDs and roving tab index are kept synchronized.
- Arrow Left/Right and Home/End keyboard navigation move focus and selection; the tab order and key-to-index behavior are isolated and covered by dependency-free tests.
- Switching the course offering returns to the connected assessment tab, clears previously loaded offering data and resets unsaved draft form fields so values are not accidentally carried into another course.
- Pending tabs explain the workflow and the missing API capability without loading sample records or simulating writes.

## API boundary

The current backend Gradebook controller exposes assessment listing, draft creation and opening. It does not expose the roster, student identity projection, score entry, moderation, grading scheme, staff-side snapshot or institutional release routes. These tabs are deliberately non-operational until the corresponding tenant-scoped API, permissions, audit and transaction contracts are implemented.

The student self-service released-results workspace remains separate and identity-bound.

## Verification

Require exact-head typecheck, production/PWA build, full test suite, CodeQL, dependency review and repository-governance checks before merge.
