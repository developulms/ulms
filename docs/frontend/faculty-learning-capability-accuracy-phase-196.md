# Faculty Learning capability accuracy — Phase 196

## Finding

The faculty workspace capability catalogue described student assignment submissions and instructor feedback APIs as pending. The current Learning module already exposes tenant-authorized assignment publishing, student submission/resubmission, instructor submission review and feedback, assignment closing, and deadline enforcement.

## Change

- Reclassify Learning spaces from workspace-only to partial API-backed capability.
- Describe the assignment publishing, student submission/resubmission and instructor feedback workflows that exist today.
- Explicitly retain broader course content, attendance and discussion as pending.
- Correct Assessment's description: assignment submission and feedback are available in Learning, while integrated assessment-to-gradebook linkage remains pending.
- Keep both destinations marked partial rather than implying full workstream completion.

## Validation

Regression tests assert the corrected status filters and capability descriptions. No module completion count changes; this is capability metadata accuracy, not a claim that the full Learning or Assessment workstreams are complete.
