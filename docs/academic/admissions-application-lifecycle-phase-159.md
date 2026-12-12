# Admissions intake and applicant decision lifecycle — Phase 159 candidate

## Scope

This phase replaces the Admissions & Applicants generic workspace destination with an API-backed tenant-scoped admissions intake and application workflow. It is a bounded admissions slice; it does not claim to implement the entire admissions or student lifecycle.

## Intake administration

- Create a draft intake linked to an active academic-program resource in the same tenant.
- Configure an application opening/closing window, minimum qualification score and explicit accepted qualification codes.
- Open an intake only inside its configured window; close an open intake with optimistic concurrency.
- Intake codes are unique within the tenant and academic programme.
- Every intake lifecycle change is written with actor attribution to the transactional outbox.

## Applicant submission and eligibility

- Authenticated applicants submit to an open intake; applicant subject identity is taken only from trusted tenant context, never from request data.
- The API validates applicant name, contact email, prior qualification code and a finite score from 0 to 100.
- Eligibility is evaluated server-side against the intake's accepted qualification codes and minimum score. Ineligible applications are retained with explicit reasons for reviewer transparency but cannot be accepted.
- A unique tenant/intake/applicant index prevents duplicate applications.
- Applicant self-history is bound to the authenticated subject and does not expose subject or tenant identifiers.

## Review and decisions

- Reviewers have separate list, review and decision permissions.
- Only submitted applications can enter review; only applications under review can receive a final decision.
- Applicants cannot review or decide their own applications.
- Acceptance requires an eligible application. Accept/reject decisions require a 5–500 character reason and optimistic expectedUpdatedAt.
- Submission, review start, decision and withdrawal events are appended to the transactional outbox in the same MongoDB transaction as each state change.
- Applicants can withdraw only their own pending applications. The API requires a caller-supplied 5–500 character withdrawal reason (no server-side default reason is substituted), records that exact normalized reason in the application and outbox event, and rejects missing or invalid reasons. Final decisions cannot be withdrawn.

## Frontend

The Admissions & Applicants workspace now provides intake configuration, opening/closing controls, applicant submission, authenticated self-history, a reviewer queue, eligibility indicators and reasoned decisions. Response contracts reject malformed status, eligibility, date, score and over-disclosing fields.

## Verification boundary

Migration 0030 creates strict tenant-scoped intake and application collections with unique intake/application constraints and review/self-history indexes. Frontend contract tests, service tests, migration tests and a real MongoDB replica-set HTTP test cover tenant isolation, eligibility, duplicate submission, permission separation, reviewer separation, decision lifecycle and outbox provenance.

This phase does not yet implement applicant document upload/verification, configurable multi-dimensional eligibility policies, interview scheduling, committee scoring, appeals, offer acceptance, admissions-to-student-record provisioning, enrolment capacity/waitlists, fee holds, timetable conflict checks or complete student self-service. ACA-006 remains In Progress; no full-module completion is claimed.
