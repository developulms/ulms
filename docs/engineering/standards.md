# Engineering standards

## General
TypeScript-first; strict typing; explicit module boundaries; validate external input; structured logs and correlation IDs; never log secrets or unnecessary personal data.

## Frontend
Accessible React composition, keyboard support, approved multi-card/multi-tab interface, responsive layouts, shared design tokens, and explicit loading/empty/error/offline/denied states.

## Backend
NestJS domain modules with Fastify; validated DTOs/schemas; OpenAPI contracts; explicit authorization and tenant context; idempotent retryable operations; durable observable background work.

## Data
MongoDB-native access boundaries, reviewed indexes, versioned migrations, tenant-aware query construction, transactions for business invariants and transactional outbox.

## Quality
Add relevant unit, integration, contract, accessibility, security and end-to-end tests. Do not claim a passing build or security status without executed evidence.

## Dependencies and versioning
Choose and document a package manager at workspace bootstrap; commit its lockfile; review dependency advisories; use semantic versioning for published contracts/packages and document breaking changes.
