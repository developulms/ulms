# Faculty capability label accuracy — Phase 200

## Finding

The faculty workspace displayed the fixed status text “student submission API pending” for every partially connected destination. This contradicted the Learning capability description and the implemented tenant-scoped assignment publishing, student submission/resubmission and instructor feedback APIs.

## Change

- Replace the stale submission-specific pending label with a truthful generic partial-integration label.
- Preserve the detailed destination description as the source of which workflows are available and which remain pending.
- Keep Learning and Assessment classified as partial; do not imply that broader course content, attendance, discussions or assessment-to-gradebook linkage are complete.
- Add a regression test that rejects reintroduction of the stale label.

## Scope and validation

This is a faculty frontend capability-label correction. It does not change APIs, authorization, tenant scope, workflow behavior, or the canonical 91-module roadmap status.
