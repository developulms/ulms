# Student Portal course registration workspace — Phase 160 candidate

The Student Portal embeds the self-service Course Registration workspace with:

- active course-offering discovery filtered by the student's effective published programme curriculum;
- client-side search by course code, title, offering identifier and academic term;
- authenticated self-registration with the offering ID only;
- server-derived student identity and tenant membership;
- current active enrolment state and archived registration history;
- strict response validation that rejects studentResourceId, tenantId, creator internals and malformed records.

The workspace does not simulate enrolment records or bypass API authorization. It requires the student's active tenant membership, student role, one unambiguous active identity link, an active programme assignment, an effective published curriculum and separate self-read/self-register permissions.

The initial slice does not yet include registration periods, prerequisites, capacity, waitlists, tuition holds, timetable conflicts, programme progression or student-initiated withdrawal.
