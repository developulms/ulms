# Student portal service destinations — Phase 199

## Change
Added an in-workspace destination-card group to the Student Workspace so learners can reach the eight major academic and campus-service areas without relying on the global sidebar.

## Destinations and readiness
- **Partial:** My learning (existing assignment/submission slice), Assessments & Grades (gradebook-backed records; broader assessment lifecycle remains pending), Academic Records (released results; transcript/progression pending).
- **Planned:** Timetable & Attendance, Student Finance, Library Services, Notices & Messages, and Student Support.

Each card navigates to the existing scoped workspace. The cards explicitly disclose readiness; planned areas remain navigation foundations and do not claim that backend transactions or records are available.

## Safety and integrity
- No mock learner, financial, library or communications data is rendered.
- No payment, attendance, messaging or support action is simulated.
- Existing API authorization and tenant context remain authoritative.
- The student portal continues to use its existing API-backed result, Learning and self-enrolment workspaces.

## Validation
Added `student-portal-navigation.test.mjs` to verify all eight destinations are present exactly once and that the five service areas without operational APIs remain marked planned. Full TypeScript/build/frontend/backend/replica-set/security checks are required before merge.

## Scope boundary
This is a navigation/discoverability improvement, not completion of the 91-module catalogue or the student services workstream. The canonical roadmap remains 11 In progress and 80 Planned.
