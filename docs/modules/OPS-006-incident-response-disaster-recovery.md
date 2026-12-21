# OPS-006 — Incident response and disaster recovery

## Implemented foundation

`services/api/src/operations/disaster-recovery-readiness.ts` provides a deterministic, metadata-only readiness evaluator for a versioned recovery plan.

- Requires tenant or platform scope and rejects cross-scope evaluation.
- Requires separate plan owner and approver identities and an explicitly approved plan.
- Validates a bounded RTO/RPO target, at least two unique escalation contacts and at least three uniquely identified recovery procedures with accountable roles and verifiable outcomes.
- Requires a runbook evidence reference, verified backup/restore dependency and observability readiness.
- Requires a recent review and successful recovery exercise, with measured RTO/RPO within the declared targets.
- Returns a bounded readiness decision without exposing contact data, credentials or evidence contents.

Focused tests cover approval separation, scope isolation, malformed and duplicate plan entries, stale/future evidence, missing dependencies and missed recovery objectives.

## Production acceptance still required

1. Integrate with OPS-002 observability and OPS-004 backup/restore services using trusted, persisted evidence rather than caller assertions.
2. Implement incident declaration, severity classification, escalation, communication and incident timeline workflows.
3. Persist versioned plans and approval transitions transactionally with audit/outbox events.
4. Implement platform and tenant recovery orchestration, failover controls, safe traffic restoration and rollback.
5. Run recurring, independently witnessed disaster-recovery exercises against production-like replica-set and application environments.
6. Measure and retain actual RTO/RPO evidence, test restoration integrity and verify tenant isolation.
7. Publish operational runbooks, incident roles, contact escalation mechanisms and tested recovery procedures in MAC/MAD.
8. Add browser, HTTP, worker and replica-set integration tests, including failed recovery and partial-failure scenarios.

**Status: Planned / implementation foundation only.** A passing policy evaluation is not evidence that a live service can recover or that the declared RTO/RPO has been achieved.
