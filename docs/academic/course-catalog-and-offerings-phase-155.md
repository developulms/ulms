# Academic course catalogue and course offering lifecycle — Phase 155

**Status: implementation candidate; awaiting exact-head CI and replica-set acceptance.**

## Scope

This phase replaces the generic Courses & Curriculum placeholder with a live tenant-scoped workspace for:
- Academic course catalogue creation, draft editing, activation and reasoned archival.
- Course offering creation from an active course, a published academic calendar term and an active academic organization.
- Offering draft editing, activation, closure, completion and reasoned cancellation.
- Search, lifecycle filters, tenant-scoped lists and visible legacy references that lack the metadata required for safe lifecycle actions.

The existing approved ULMS shell and navigation are preserved.

## API

### Course catalogue

- `GET /academic/courses?status=all&limit=100`
- `POST /academic/courses`
- `GET /academic/courses/:courseId`
- `PATCH /academic/courses/:courseId`
- `POST /academic/courses/:courseId/activate`
- `POST /academic/courses/:courseId/archive`

Courses are created as drafts. Draft edits require the latest canonical `expectedUpdatedAt`. Activation revalidates the linked department/faculty. Archival requires a reason and is blocked while draft, active or closed offerings depend on the course.

### Course offerings

- `GET /academic/course-offerings?status=all&limit=100`
- `POST /academic/course-offerings`
- `GET /academic/course-offerings/:offeringId`
- `PATCH /academic/course-offerings/:offeringId`
- `POST /academic/course-offerings/:offeringId/activate`
- `POST /academic/course-offerings/:offeringId/close`
- `POST /academic/course-offerings/:offeringId/complete`
- `POST /academic/course-offerings/:offeringId/cancel`

Creation validates that the course and organization are active, and that the selected term belongs to a published calendar and is neither cancelled nor completed. The offering stores a stable `calendarId:termCode` academic-term reference and registers an `academic-term-dependencies` record in the same MongoDB transaction.

Activation revalidates the linked course, organization and term. Closing increments `gradebookGuardRevision` on the same offering document used by Gradebook transactions, serializing closure against concurrent Gradebook writes. Closing also releases the active term dependency so the calendar can complete the term. An offering can be completed only after its term is completed. Draft cancellation requires a reason and releases the term dependency atomically.

## Data and governance

Migration 0027 creates the strict tenant-scoped `academic_courses` collection with unique tenant course codes and department/status indexes. Existing migration 0019 already defines the tenant-scoped `academic_course_offerings` collection and unique offering codes.

All write operations use optimistic concurrency and transactional outbox events. The CourseOfferingWorkspace validates API responses, reads actual course/calendar/organization/offering records, and does not fabricate demo records. Legacy offering references without course/term/organization metadata remain visible but have lifecycle controls disabled until reconciled.

The AcademicModule now registers AcademicOrganizationController and AcademicOrganizationService as well as the new course and offering controllers. This repairs the previously unwired organization API integration used by the existing Organizations workspace.

## Verification and remaining scope

This phase is not yet merged or verified. Required checks include TypeScript typecheck, production build, frontend contract/workspace tests, migration tests, and replica-set HTTP integration for course creation, offering activation, Gradebook discovery, close/term completion/offering completion, cancellation, tenant isolation and course archival guards.

This does not complete curriculum/programme structures, prerequisites, instructor assignment, timetable/capacity, enrolment, fees/finance, transcripts or the 91-module catalogue. Course and offering administration is one operational slice, not whole-project frontend completion.
