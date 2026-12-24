export type MacWorkerFailureClass = "transient" | "permanent" | "unknown";
export type MacWorkerRecoveryAction = "retry" | "reconcile" | "dead-letter" | "cancel" | "hold";

export interface MacWorkerOutcomeContext {
  readonly attempt: number;
  readonly maxAttempts: number;
  readonly cancellationRequested: boolean;
  readonly providerOutcome: "not-started" | "confirmed-success" | "confirmed-failure" | "unknown";
  readonly failureClass: MacWorkerFailureClass | null;
  readonly idempotencyKey: string;
  readonly resourceOwnershipVerified: boolean;
}

export interface MacWorkerRecoveryDecision {
  readonly action: MacWorkerRecoveryAction;
  readonly code: string;
  readonly retryAfterMs: number | null;
  readonly requiresReconciliation: boolean;
}

/**
 * Pure fail-closed execution/recovery policy. This policy never performs a
 * provider call or changes persistence; callers must apply its decision with
 * tenant/version/fencing checks and append-only audit evidence.
 */
export function evaluateMacWorkerRecovery(context: MacWorkerOutcomeContext): MacWorkerRecoveryDecision {
  const reject = (code: string): MacWorkerRecoveryDecision =>
    Object.freeze({ action: "hold", code, retryAfterMs: null, requiresReconciliation: false });

  if (!context || typeof context !== "object" || Array.isArray(context) ||
      Object.keys(context).some((key) => ![
        "attempt", "maxAttempts", "cancellationRequested", "providerOutcome",
        "failureClass", "idempotencyKey", "resourceOwnershipVerified"
      ].includes(key)) ||
      !Number.isSafeInteger(context.attempt) || context.attempt < 1 ||
      !Number.isSafeInteger(context.maxAttempts) || context.maxAttempts < 1 ||
      context.attempt > context.maxAttempts ||
      typeof context.cancellationRequested !== "boolean" ||
      !["not-started", "confirmed-success", "confirmed-failure", "unknown"].includes(context.providerOutcome) ||
      ![null, "transient", "permanent", "unknown"].includes(context.failureClass) ||
      typeof context.idempotencyKey !== "string" ||
      !/^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/.test(context.idempotencyKey) ||
      typeof context.resourceOwnershipVerified !== "boolean") return reject("INVALID_RECOVERY_CONTEXT");

  if (!context.resourceOwnershipVerified) return reject("RESOURCE_OWNERSHIP_UNVERIFIED");

  if (context.providerOutcome === "confirmed-success") {
    return Object.freeze({ action: "hold", code: "SUCCESS_REQUIRES_VERIFICATION", retryAfterMs: null, requiresReconciliation: true });
  }

  if (context.cancellationRequested) {
    if (context.providerOutcome === "unknown") {
      return Object.freeze({ action: "reconcile", code: "CANCEL_REQUIRES_OUTCOME_RECONCILIATION", retryAfterMs: null, requiresReconciliation: true });
    }
    return Object.freeze({ action: "cancel", code: "CANCELLATION_SAFE_TO_APPLY", retryAfterMs: null, requiresReconciliation: false });
  }

  if (context.providerOutcome === "unknown" || context.failureClass === "unknown") {
    return Object.freeze({ action: "reconcile", code: "UNKNOWN_PROVIDER_OUTCOME", retryAfterMs: null, requiresReconciliation: true });
  }

  if (context.providerOutcome === "confirmed-failure" && context.failureClass === "permanent") {
    return Object.freeze({ action: "dead-letter", code: "PERMANENT_PROVIDER_FAILURE", retryAfterMs: null, requiresReconciliation: false });
  }

  if (context.providerOutcome === "confirmed-failure" && context.failureClass === "transient") {
    if (context.attempt >= context.maxAttempts) {
      return Object.freeze({ action: "dead-letter", code: "RETRY_LIMIT_EXHAUSTED", retryAfterMs: null, requiresReconciliation: false });
    }
    // Bounded exponential backoff, capped at five minutes; no jitter in the
    // pure policy so tests and persisted retry scheduling remain deterministic.
    const retryAfterMs = Math.min(5 * 60_000, 1_000 * (2 ** Math.min(context.attempt - 1, 8)));
    return Object.freeze({ action: "retry", code: "TRANSIENT_FAILURE_RETRY", retryAfterMs, requiresReconciliation: false });
  }

  if (context.providerOutcome === "not-started") {
    if (context.failureClass === "permanent") {
      return Object.freeze({ action: "dead-letter", code: "PERMANENT_PRE_EXECUTION_FAILURE", retryAfterMs: null, requiresReconciliation: false });
    }
    if (context.failureClass === "transient") {
      if (context.attempt >= context.maxAttempts) {
        return Object.freeze({ action: "dead-letter", code: "RETRY_LIMIT_EXHAUSTED", retryAfterMs: null, requiresReconciliation: false });
      }
      const retryAfterMs = Math.min(5 * 60_000, 1_000 * (2 ** Math.min(context.attempt - 1, 8)));
      return Object.freeze({ action: "retry", code: "TRANSIENT_PRE_EXECUTION_FAILURE", retryAfterMs, requiresReconciliation: false });
    }
    return Object.freeze({ action: "hold", code: "PRE_EXECUTION_OUTCOME_UNCLASSIFIED", retryAfterMs: null, requiresReconciliation: false });
  }

  return reject("RECOVERY_DECISION_UNAVAILABLE");
}

/** A lease heartbeat must leave enough time for a failed renewal to stop work. */
export function evaluateMacWorkerHeartbeat(
  leaseRemainingMs: number,
  heartbeatIntervalMs: number,
  providerCallTimeoutMs: number
): Readonly<{ allowed: boolean; code: string }> {
  if (!Number.isSafeInteger(leaseRemainingMs) || leaseRemainingMs < 1 ||
      !Number.isSafeInteger(heartbeatIntervalMs) || heartbeatIntervalMs < 1 ||
      !Number.isSafeInteger(providerCallTimeoutMs) || providerCallTimeoutMs < 1) {
    return Object.freeze({ allowed: false, code: "INVALID_HEARTBEAT_BOUNDS" });
  }
  if (heartbeatIntervalMs * 3 > leaseRemainingMs) {
    return Object.freeze({ allowed: false, code: "HEARTBEAT_INTERVAL_TOO_LONG" });
  }
  if (providerCallTimeoutMs >= leaseRemainingMs - heartbeatIntervalMs) {
    return Object.freeze({ allowed: false, code: "PROVIDER_CALL_CAN_OUTLIVE_LEASE" });
  }
  return Object.freeze({ allowed: true, code: "HEARTBEAT_BOUNDS_VALID" });
}
