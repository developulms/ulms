# Academic program and curriculum lifecycle — Phase 157

## Scope

This increment connects the Academic Structure destination to tenant-scoped program and curriculum records. It provides the initial program catalogue, versioned curriculum requirements, effective academic-term validation and publication/retirement lifecycle. It is not a full degree-audit or admissions implementation.

## Program API

- `GET /academic/programs?status=all&limit=100` and `GET /academic/programs/:programId` read tenant-scoped programmes.
- `POST /academic/programs` creates a draft programme.
- `PATCH /academic/programs/:programId` updates a draft with an expected `updatedAt`.
- `POST /academic/programs/:programId/activate` activates a draft after revalidating its active academic department.
- `POST /academic/programs/:programId/archive` archives an active programme with a reason; the server rejects archival while draft or published curriculum versions remain.

Programme fields include a unique tenant code, name, department, award level and bounded duration in academic terms. All transitions write transactional outbox events.

## Curriculum API

- `GET /academic/programs/:programId/curricula?status=all&limit=100` lists immutable version history.
- `POST /academic/programs/:programId/curricula` creates the next draft version.
- `PATCH /academic/programs/:programId/curricula/:curriculumId` updates a draft using optimistic concurrency.
- `POST /academic/programs/:programId/curricula/:curriculumId/publish` publishes an immutable version.
- `POST /academic/programs/:programId/curricula/:curriculumId/retire` retires a published version with a mandatory reason.

Each curriculum requirement snapshots the active course ID, code, title and credits, plus required/elective classification and programme term sequence. The API revalidates the active programme and department, active course references, published academic calendar and scheduled/active effective term on create/update/publish. Requirement IDs must be unique and term sequence cannot exceed programme duration. Total credits are computed server-side, never trusted from the browser.

Only one published curriculum version may exist per programme. A replacement draft can be prepared, but the current published version must first be retired with a reason. The MongoDB partial unique index enforces this rule under concurrency. Published versions are never edited; a new version is created instead.

## Persistence and security

Migration 0028 creates strict tenant-scoped `academic_programs` and `academic_curriculum_versions` collections with unique programme-code, version, status and one-published-version indexes. Program/curriculum writes and their outbox events share MongoDB transactions. All reads and writes use the tenant collection factory and permission checks.

Permissions are explicit: `academic.program.read/create/update/activate/archive` and `academic.curriculum.read/create/update/publish/retire`. The API does not silently grant them to any role.

## Frontend

The existing Academic Structure navigation destination now renders Program & Curriculum Management. It loads programmes, active courses, published calendars and the active academic organization hierarchy from tenant APIs. Staff can create/update/activate/archive programmes; select a programme; assemble and edit draft curriculum requirements; publish immutable versions; and retire published versions with a reason. All server responses are validated before rendering or changing state.

## Verification boundary

The replica-set HTTP acceptance test covers program creation/update/activation/archive, curriculum draft creation/update, course/term reference validation, version sequencing, one-published-version enforcement, reasoned retirement, permission denial and tenant isolation. Validation and migration tests cover strict payloads, strict MongoDB schemas and indexes. Exact-head CI, CodeQL, dependency review and repository governance must pass before merge.

Not implemented by this phase: course prerequisites/corequisites, elective groups and minimum elective credits, learning outcomes, program accreditation, admissions and enrollment eligibility, degree audit, timetable assignment, student progression, GPA/CGPA, transcripts and full finance/fees integration. The 91-module catalogue is not complete.
