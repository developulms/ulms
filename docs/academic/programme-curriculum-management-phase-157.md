# Programme and curriculum version management — Phase 157

## Scope

Phase 157 adds the first API-backed programme curriculum workflow to the Academic Structure workspace. Academic programmes are registered tenant resources attached to a faculty resource; curriculum versions reference active catalogue courses.

## API and lifecycle

- `GET /academic/programs/:programId/curricula` lists at most 100 versions for an active programme in the current tenant.
- `POST /academic/programs/:programId/curricula` creates a draft version with effective dates and 1–500 course requirements.
- `PATCH /academic/programs/:programId/curricula/:curriculumId` edits only a draft version and requires the latest `expectedUpdatedAt`.
- `POST /academic/programs/:programId/curricula/:curriculumId/publish` publishes a validated draft.
- `POST /academic/programs/:programId/curricula/:curriculumId/retire` retires the published version with a mandatory reason.

The server resolves the programme resource and all course references within the immutable active tenant context. Every course must be active in the tenant catalogue, appear once, and have a credit value matching its catalogue record. Required courses and named elective groups are represented explicitly. Published and retired versions cannot be edited. A unique partial index permits at most one published curriculum per programme; the existing published version must be retired before its successor can be published. Course archival is blocked while a draft or published curriculum still references it.

Every create, update, publish and retire operation uses a MongoDB transaction and appends an outbox event in the same transaction. The new strict collection migration is 0028; it creates tenant/program/version uniqueness, one-published-version enforcement, programme history and effective-date indexes.

## Frontend

The existing Academic Structure navigation destination now renders a dedicated Programme & Curriculum workspace. It loads active programme resources, active faculty resources and active courses; supports programme registration, draft curriculum creation/editing, required/elective course composition, effective dates, publication, retirement, search and version history. Response contracts reject cross-programme records, duplicate versions/courses, unexpected fields and malformed dates. The UI sends only identifiers and selected course references; the API independently verifies every relationship and permission.

## Verification boundary

Unit tests cover curriculum payload and lifecycle validation. Migration tests cover strict schema and index declarations. Frontend contract tests cover programme, faculty, course and curriculum response validation and route wiring. Exact-head CI, CodeQL, dependency review, repository governance and replica-set HTTP acceptance are required before merge.

This phase does not yet implement prerequisite graphs, degree audits, progression rules, accreditation mapping, curriculum approval committees, programme admissions, student cohort assignment, registration, timetable/attendance, or transcript integration. It is not a completion claim for the Academic Structure workstream or the 91-module catalogue.
