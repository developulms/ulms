# Student registration capability disclosure — Phase 164

**Frontend fix:** `c825eb22c4dfd7b4eff52ed976fb96be44fc955e`  
**Regression test:** `e4d59b923fec969c84e54066494df10aa2d2210a`

## Finding

The student course-registration workspace's explanatory note understated backend capabilities. The authoritative `InstitutionalResourceService` and its integration tests already enforce active student membership, an unambiguous active identity link, active student and offering records, effective published programme-curriculum inclusion, published calendar and eligible term, configured registration windows, offering capacity and duplicate active-enrolment prevention.

## Change

Updated the student-facing disclosure to describe those server-enforced checks accurately. The UI also explicitly identifies remaining gaps: waitlist management, prerequisite-rule evaluation, fee-hold clearance and timetable-collision checks. The frontend does not simulate or bypass those controls.

## Verification

Added a regression test that checks the disclosure against the implemented capability boundary and prevents the previous inaccurate text from returning. CI and security checks are triggered on the updated main branch; their result must be checked before declaring this change verified.
