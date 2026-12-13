# Admissions API availability and truthful empty states — Phase 181

## Change

The admissions workspace now tracks the validity of the programme, intake, reviewer-queue and applicant-self-service responses independently.

- A verified empty response is presented as an empty result.
- A failed request or invalid response is presented as unavailable, not as proof that no records exist.
- Summary metrics display an em dash until their corresponding response has been validated.
- The existing per-panel permission model remains intact; an unavailable panel does not disable unrelated panels.
- Existing mutation success messages continue to depend on a successfully refreshed, validated view.

## Security and correctness

The change does not add client-side authorization, fabricate records, change API contracts, or weaken server-side tenant/RBAC/ABAC controls. It preserves the existing API request paths and response validators.

## Verification

The admissions workspace tests now assert the distinction between verified empty results and unavailable/invalid API responses, including metric and reviewer-queue presentation. CI typecheck, frontend tests, build and PWA verification are required before merge.

## Scope boundary

This phase improves frontend truthfulness and operational feedback for the existing admissions API. It does not claim applicant document intake, credential verification, interviews, committee scoring, offer acceptance or admissions-to-student-record provisioning are implemented.
