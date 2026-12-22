# LRN-004 — Assignment creation and submission

## Implemented increment
- Tenant-scoped API supports draft assignment creation, publish and close transitions.
- Students can submit and resubmit text responses to published assignments; deadline checks are enforced server-side.
- Instructors can list submissions and review or return work with feedback and optimistic update timestamps.
- Student identity links and active course enrollment are resolved from tenant-owned server records.
- Business mutations write transactional outbox events; the React LearningWorkspace validates responses, handles tenant/session changes and exposes instructor/student workflows.

## Remaining acceptance
File uploads and malware scanning, rubrics, plagiarism/integrity integrations, richer grading handoff, course workspace/content integration, worker notifications, replica-set HTTP, browser, accessibility, load and production acceptance remain open.

**Status: In progress; this is not whole-module acceptance.**
