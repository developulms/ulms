# Student enrolment and academic-term dependency integration

## Delivered implementation

Student self-service enrolment now participates in the academic-term dependency registry in the same MongoDB transaction as the enrolment record and its outbox event.

- Registration resolves the active offering's canonical `calendarId:termCode` reference and registers an `enrolment` dependency keyed by the persisted enrolment record ID.
- Student withdrawal releases that dependency in the same transaction as the enrolment state change and withdrawal outbox event.
- Privileged institutional-resource archival of an enrolment uses the same release path.
- The dependency guard remains the serialization point shared with academic-term cancellation, preventing a new enrolment dependency from committing concurrently with a successful cancellation.
- `releaseIfRegistered` safely handles pre-existing enrolments created before this adapter existed: absent or already-released records do not block legitimate withdrawal. New registrations always create the dependency before commit.
- If the dependency integration is unavailable, the enrolment mutation fails closed rather than committing a record without its term dependency.

## Transaction and identity boundaries

The adapter uses the existing trusted tenant context, tenant-scoped collection factory, authenticated student resolution, and caller-provided MongoDB session. It does not accept a tenant ID, calendar ID, term code, or student identity from the self-service request. Those values are derived from the verified student record and persisted course offering.

No additional migration is required: the dependency registry and per-term guard collections already exist. Existing legacy enrolments are handled idempotently on release; this change does not invent dependencies for historical data.

## Verification

Automated service tests assert that registration and release use the same transaction session and that privileged archival releases the matching dependency. Dependency-service tests cover the legacy/already-released idempotent path. The repository CI workflow remains the authoritative typecheck/build/test gate; a real MongoDB replica-set race test is required before claiming production acceptance.

## Remaining domain adapters

This change completes only the enrolment adapter. Automatic adapters for timetable, attendance, assessment and finance remain separate work items. Course offering already has its own transactional registration/release adapter. Do not mark the overall academic-term integration complete until each domain adapter, cancellation compensation policy and replica-set race acceptance is verified.
