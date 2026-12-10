# Academic calendar policy retirement HTTP contract

The policy service contains the transactional retirement workflow, but a repository API-surface audit found that its controller had not exposed the route. The route is now available as:

`POST /academic/calendar-policies/:policyId/retire`

Request body:

```json
{
  "reason": "The institution approved a replacement policy version.",
  "expectedUpdatedAt": "2026-12-10T12:00:00.000Z"
}
```

The endpoint requires `academic.calendar.policy.retire`. The service validates the reason and canonical optimistic-concurrency token, checks the active tenant, performs the tenant-scoped compare-and-set, advances the shared tenant/policy-code serialization guard, and commits the reason-bearing audit record and transactional outbox event with the retirement state in one MongoDB transaction.

The controller contract test verifies the HTTP method and path, permission metadata, and delegation of the policy ID, reason and expected version token. The service tests remain responsible for transaction, tenant isolation, guard, audit and outbox behavior.

This closes the missing HTTP exposure only; it does not change policy lifecycle rules or mark ACA-001 complete.
