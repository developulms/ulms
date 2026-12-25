const test = require("node:test");
const assert = require("node:assert/strict");
const {
  evaluateMacWorkerRecovery,
  evaluateMacWorkerHeartbeat
} = require("../dist/mac/mac-deployment-worker-recovery-policy");

const base = {
  attempt: 1,
  maxAttempts: 5,
  cancellationRequested: false,
  providerOutcome: "not-started",
  failureClass: "transient",
  idempotencyKey: "mac-op-00000001",
  resourceOwnershipVerified: true
};

test("retries transient failures with deterministic bounded backoff", () => {
  assert.deepEqual(evaluateMacWorkerRecovery(base), {
    action: "retry",
    code: "TRANSIENT_PRE_EXECUTION_FAILURE",
    retryAfterMs: 1000,
    requiresReconciliation: false
  });
  assert.equal(evaluateMacWorkerRecovery({ ...base, attempt: 5 }).action, "dead-letter");
  assert.equal(evaluateMacWorkerRecovery({ ...base, attempt: 5 }).code, "RETRY_LIMIT_EXHAUSTED");
});

test("unknown provider outcomes always require reconciliation before retry or cancellation", () => {
  const decision = evaluateMacWorkerRecovery({
    ...base,
    providerOutcome: "unknown",
    cancellationRequested: true
  });
  assert.equal(decision.action, "reconcile");
  assert.equal(decision.requiresReconciliation, true);
});

test("permanent failures dead-letter and confirmed success is held for verification", () => {
  assert.equal(evaluateMacWorkerRecovery({
    ...base,
    providerOutcome: "confirmed-failure",
    failureClass: "permanent"
  }).action, "dead-letter");
  assert.equal(evaluateMacWorkerRecovery({
    ...base,
    providerOutcome: "confirmed-success",
    failureClass: null
  }).code, "SUCCESS_REQUIRES_VERIFICATION");
});

test("unverified resource ownership and malformed context fail closed", () => {
  assert.equal(evaluateMacWorkerRecovery({
    ...base,
    resourceOwnershipVerified: false
  }).code, "RESOURCE_OWNERSHIP_UNVERIFIED");
  assert.equal(evaluateMacWorkerRecovery({
    ...base,
    attempt: 0
  }).code, "INVALID_RECOVERY_CONTEXT");
});

test("heartbeat bounds leave lease time for a failed renewal to stop work", () => {
  assert.equal(evaluateMacWorkerHeartbeat(120000, 20000, 30000).allowed, true);
  assert.equal(evaluateMacWorkerHeartbeat(120000, 50000, 30000).code, "HEARTBEAT_INTERVAL_TOO_LONG");
  assert.equal(evaluateMacWorkerHeartbeat(60000, 10000, 55000).code, "PROVIDER_CALL_CAN_OUTLIVE_LEASE");
});

test("rejects inherited properties and accessor-backed context without invoking getters", () => {
  const inherited = Object.create(base);
  assert.equal(evaluateMacWorkerRecovery(inherited).code, "INVALID_RECOVERY_CONTEXT");

  let getterInvoked = false;
  const accessor = { ...base };
  Object.defineProperty(accessor, "attempt", {
    enumerable: true,
    get() {
      getterInvoked = true;
      return 1;
    }
  });
  assert.equal(evaluateMacWorkerRecovery(accessor).code, "INVALID_RECOVERY_CONTEXT");
  assert.equal(getterInvoked, false);
});

test("rejects symbol and non-enumerable context properties", () => {
  const symbolContext = { ...base, [Symbol("unexpected")]: true };
  assert.equal(evaluateMacWorkerRecovery(symbolContext).code, "INVALID_RECOVERY_CONTEXT");

  const hiddenContext = { ...base };
  Object.defineProperty(hiddenContext, "unexpected", { value: true, enumerable: false });
  assert.equal(evaluateMacWorkerRecovery(hiddenContext).code, "INVALID_RECOVERY_CONTEXT");
});
