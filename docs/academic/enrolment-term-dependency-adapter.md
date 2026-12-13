# Student enrolment and academic-term dependency integration

## Delivered implementation

Student self-service enrolment participates in the academic-term dependency registry in the same MongoDB transaction as the enrolment record and its outbox event.

- Registration resolves the active offering's canonical `calendarId:termCode` reference and registers an `enrolment` dependency keyed by the persisted enrolment record ID.
- Student withdrawal releases that dependency in the same transaction as the enrolment state change and withdrawal outbox event.
- Privileged institutional-resource archival of an enrolment uses the same release path.
- The dependency guard remains the serialization point shared with academic-term cancellation, preventing a new enrolment dependency from committing concurrently with a successful cancellation.
- `releaseIfRegistered` safely handles pre-existing enrolments created before this adapter existed: absent or already-released records do not block legitimate withdrawal. New registrations always create the dependency before commit.
- If the dependency integration is unavailable, the enrolment mutation fails closed rather than committing a record without its term dependency.

## Existing course-offering and assessment coverage

Course offerings already register one `course-offering` dependency when created and release it transactionally when the offering reaches a terminal lifecycle state. This dependency intentionally spans the active offering's full lifetime; it therefore prevents term cancellation while any assessments and gradebook work are still attached to that active offering.

Gradebook operations also serialize against course-offering lifecycle changes: `GradebookService.assertOfferingAccess(..., session)` updates the same tenant-scoped offering document inside the caller's MongoDB transaction. A concurrent close/cancellation path that touches that offering must therefore conflict and retry rather than silently racing an in-flight gradebook mutation. A second assessment-level dependency would duplicate the lifetime guard without adding a distinct lifecycle boundary. Revisit this decision if assessments are later allowed to outlive, or be managed independently of, their course offering.

## Transaction and identity boundaries

The enrolment adapter uses the existing trusted tenant context, tenant-scoped collection factory, authenticated student resolution, and caller-provided MongoDB session. It does not accept a tenant ID, calendar ID, term code, or student identity from the self-service request. Those values are derived from the verified student record and persisted course offering.

No additional migration is required: the dependency registry and per-term guard collections already exist. Existing legacy enrolments are handled idempotently on release; this change does not invent dependencies for historical data.

## Verification

Automated service tests assert that registration and release use the same transaction session and that privileged archival releases the matching dependency. Dependency-service tests cover the legacy/already-released idempotent path. The shared dependency-guard integration test exercises the MongoDB replica-set cancellation/registration race. A live MongoDB replica-set race that exercises the complete HTTP self-enrolment workflow, plus rollback injection and deployment-environment acceptance, remains required before production acceptance.

## Remaining domain work

- **Timetable and attendance:** no dedicated timetable or attendance service currently exists under `services/api/src`; build the domain workflows first, then register/release their term dependencies in the same transactions as their authoritative records and outbox events.
- **Finance:** no dedicated finance service currently exists under `services/api/src`; implement the finance lifecycle and define which obligations block term cancellation before adding its adapter.
- **Registration and examination windows / holidays:** wire the already-governed institutional policy windows into their actual registration and examination workflows. Those domain workflows are not yet present as dedicated API services.
- **Cancellation compensation:** define and implement approved compensation/rollback behavior for downstream records before broadening cancellation beyond the current guarded lifecycle.
- **Acceptance:** add live replica-set HTTP tests for enrolment, tenant isolation, concurrent cancellation, rollback injection and migration upgrades. Do not mark the overall academic-term integration or ACA-001 complete until its full acceptance criteria pass.

The course-offering dependency is the lifecycle guard for its assessments; assessment is not tracked as a separate registry adapter. Do not report timetable, attendance or finance as integrated until their domain workflows and transactional adapters exist.
