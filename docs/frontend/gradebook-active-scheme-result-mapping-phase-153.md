# Gradebook active grading-scheme result mapping — Phase 153

**Scope:** connect the versioned course-offering grading-scheme registry to live weighted course-result calculation and its frontend presentation.

## Delivered in this phase

- The result API reads the active scheme for the selected offering inside the existing MongoDB transaction.
- It validates the active scheme before mapping: 2–20 bands, unique grade labels, unique ascending thresholds, first threshold at 0%, thresholds within 0–100%, and grade points within 0–10.
- Each weighted percentage is mapped to the highest threshold not exceeding that percentage.
- No active scheme means percentage-only output; ULMS does not invent a default scale.
- The response includes scheme ID, version, name and bands when active.
- The transactional outbox event records the applied scheme ID and version.
- The frontend validates the scheme and checks each returned grade/grade-point pair against the percentage and returned thresholds.
- The Gradebook results tab displays grade and grade point only when the API confirms an active scheme.
- Unit and HTTP replica-set integration tests cover mapped and unmapped results.

## Verification boundary

This phase makes the live Gradebook calculation use the active institutional scale. It does not create immutable result snapshots, certify or release results, supersede/revoke published results, or complete the student transcript/history lifecycle. Those remain explicit outstanding workflows.

## Source files

- `services/api/src/academic/gradebook.service.ts`
- `services/api/test/gradebook-draft-score-entry.test.cjs`
- `services/api/test/gradebook-assessment-http.integration.test.cjs`
- `apps/web/src/gradebook-results-contract.mjs`
- `apps/web/src/gradebook-results-contract.d.mts`
- `apps/web/src/gradebook-results-contract.test.mjs`
- `apps/web/src/GradebookWorkspace.tsx`

