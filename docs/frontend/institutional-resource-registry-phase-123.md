# Institutional resource registry foundation — Phase 123

## Scope

Introduces the MongoDB schema foundation required before Gradebook roster and student identity projection can be implemented safely.

## Migration

- Adds migration `0020` for `tenant_resource_registry`.
- Uses strict JSON Schema validation and rejects invalid writes.
- Explicitly includes both `student` and `enrollment` resource types, resolving the recovered repository's mismatch where the resource service included students but its migration enum did not.
- Includes tenant-scoped uniqueness by resource type and identifier.
- Adds bounded lookup indexes for resource type/status/name and parent-child traversal.
- Supports parent resource type and identifier fields so the application service can enforce ownership and relationship rules.

## Security and implementation boundary

This phase creates the collection and indexes only. It does **not** expose resource creation, roster, or student identity endpoints. Those require a controlled service that validates parent ownership, tenant context, resource lifecycle, authorization, audit/outbox evidence, and replica-set transaction behavior. The frontend must continue to show Gradebook roster and identity projection as API pending until those controls and endpoints are implemented.

## Verification

Migration tests verify strict validation, inclusion of student/enrollment resource types, tenant-scoped indexes, registration order, and safe reruns. Full API typecheck, migration tests, replica-set integration tests, and all repository-required checks remain mandatory before merge.
