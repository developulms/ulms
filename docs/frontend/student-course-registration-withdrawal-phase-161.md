# Student course registration and withdrawal — Phase 161 candidate

The Student Portal now lets an authenticated student:

- discover active offerings in the effective published programme curriculum;
- register in an eligible active offering;
- view their own active and archived enrolment records;
- request withdrawal from an active enrolment with a mandatory reason;
- see archived history retained after withdrawal and re-register later if the offering remains eligible and active.

The API derives student identity from trusted membership and identity-link records. Withdrawal is scoped to the resolved student resource and the exact active enrolment. The client supplies only the enrolment reference, current version and reason.

Institutional withdrawal approvals, deadlines, refunds, finance holds, waitlist promotion, prerequisite reevaluation and timetable conflict remediation remain outside this phase.
