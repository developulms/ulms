# LRN-001 — Student course-space projection and workspace

## API contract

`GET /learning/courses/me` derives the student from trusted tenant context, active membership and exactly one active identity link. It resolves active enrollments and tenant-owned academic offerings/courses, returning a minimal projection rather than raw documents. The explicit permission is `learning.course.self.read`.

## Data and lifecycle rules

Active enrollments expose active, closed and completed offerings. Draft and cancelled offerings are not course spaces. Missing or cross-tenant course references fail closed. Historical completed offerings remain visible as context, while assignment submission remains governed by its existing assignment/offer status and due-date rules.

## Frontend behavior

The learning workspace renders course cards and filters the existing student assignment list by selected offering. Loading, unavailable and verified-empty states remain distinct. Tenant switch and session expiry invalidate in-flight requests and clear tenant-scoped state.

## Permission dependency

IAM-003 must grant `learning.course.self.read` to the appropriate student role. The API guard and service both enforce this permission; the workspace does not infer access from the presence of a student profile alone.

## Not implemented

Course content/materials, learning modules/lessons, quizzes, discussions, instructor course discovery, gradebook integration, attendance, notification delivery, Caliper analytics, offline course cache, browser accessibility and replica-set acceptance remain outstanding.
