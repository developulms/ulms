import { types as utilTypes } from "node:util";

const STATES = new Set(["requested","validated","awaiting-approval","approved","queued","executing","verifying","succeeded","failed","rollback-pending","rolling-back","rolled-back","cancelled"]);
const TERMINAL = new Set(["succeeded","rolled-back","cancelled"]);
const TRANSITIONS: Record<string, Set<string>> = {
  requested: new Set(["validated","cancelled"]),
  validated: new Set(["awaiting-approval","approved","cancelled"]),
  "awaiting-approval": new Set(["approved","cancelled"]),
  approved: new Set(["queued","cancelled"]),
  queued: new Set(["executing","cancelled"]),
  executing: new Set(["verifying","failed"]),
  verifying: new Set(["succeeded","failed"]),
  failed: new Set(["rollback-pending"]),
  "rollback-pending": new Set(["rolling-back"]),
  "rolling-back": new Set(["rolled-back","failed"]),
  succeeded: new Set(), "rolled-back": new Set(), cancelled: new Set()
};
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;
const SAFE_ACTOR = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;

type SafeRecord = Record<string, unknown>;

/**
 * Snapshot an allowlisted plain record without invoking getters or proxy traps.
 * util.types.isProxy is checked before any reflective operation.
 */
function snapshotRecord(
  value: unknown,
  allowedKeys: readonly string[],
  requiredKeys: readonly string[] = []
): SafeRecord | null {
  if (value === null || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) return null;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowedKeys.includes(key)) ||
        requiredKeys.some(key => !keys.includes(key))) return null;

    const descriptors = Object.getOwnPropertyDescriptors(value);
    const snapshot = Object.create(null) as SafeRecord;
    for (const key of keys as string[]) {
      const descriptor = descriptors[key];
      if (!descriptor || descriptor.enumerable !== true ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value")) return null;
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch {
    return null;
  }
}

function iso(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}

function reject(code: string) { return Object.freeze({ allowed: false, code }); }

/** Pure transition gate. Persistence must enforce compare-and-swap on operation version. */
export function evaluateDeploymentOperationTransition(
  operation: unknown,
  request: unknown,
  trustedContext: unknown
) {
  const op = snapshotRecord(
    operation,
    ["operationId","tenantId","state","version","idempotencyKey","createdAt","updatedAt","lease","payload","history"],
    ["operationId","tenantId","state","version","idempotencyKey","createdAt","updatedAt"]
  );
  const change = snapshotRecord(
    request,
    ["targetState","expectedVersion","idempotencyKey","actorId","occurredAt","reason"],
    ["targetState","expectedVersion","idempotencyKey","actorId","occurredAt","reason"]
  );
  const context = snapshotRecord(
    trustedContext,
    ["tenantId","asOf","workerId","fencingToken"],
    ["tenantId","asOf"]
  );
  if (!op || !change || !context) throw new TypeError("Operation, request and trusted context must be safely readable plain objects.");

  const operationId = op.operationId;
  const tenantId = op.tenantId;
  const state = op.state;
  const version = op.version;
  const idempotencyKey = op.idempotencyKey;
  const createdAt = op.createdAt;
  const updatedAt = op.updatedAt;
  const targetState = change.targetState;
  const expectedVersion = change.expectedVersion;
  const requestIdempotencyKey = change.idempotencyKey;
  const actorId = change.actorId;
  const occurredAt = change.occurredAt;
  const reason = change.reason;
  const asOf = context.asOf;

  if (typeof operationId !== "string" || !ID.test(operationId) ||
      typeof tenantId !== "string" || !SAFE_ACTOR.test(tenantId) ||
      typeof state !== "string" || !STATES.has(state) ||
      !Number.isSafeInteger(version) || (version as number) < 0 ||
      typeof idempotencyKey !== "string" || !ID.test(idempotencyKey) ||
      !iso(createdAt) || !iso(updatedAt) ||
      typeof targetState !== "string" || !STATES.has(targetState) ||
      !Number.isSafeInteger(expectedVersion) ||
      typeof requestIdempotencyKey !== "string" || !ID.test(requestIdempotencyKey) ||
      typeof actorId !== "string" || !SAFE_ACTOR.test(actorId) ||
      !iso(occurredAt) ||
      typeof reason !== "string" || reason.trim().length < 8 || reason.length > 500 ||
      context.tenantId !== tenantId || !iso(asOf)) return reject("INVALID_OPERATION_ENVELOPE");

  if (expectedVersion !== version) return reject("VERSION_CONFLICT");
  if (requestIdempotencyKey !== idempotencyKey) return reject("IDEMPOTENCY_KEY_MISMATCH");
  if (Date.parse(occurredAt) > Date.parse(asOf) || Date.parse(occurredAt) < Date.parse(updatedAt)) return reject("INVALID_TRANSITION_TIME");
  if (TERMINAL.has(state)) return reject("TERMINAL_STATE_IMMUTABLE");
  if (!TRANSITIONS[state].has(targetState)) return reject("TRANSITION_NOT_ALLOWED");

  if (state === "queued" && targetState === "executing") {
    const lease = snapshotRecord(op.lease, ["workerId","fencingToken","expiresAt"], ["workerId","fencingToken","expiresAt"]);
    if (!lease || typeof lease.workerId !== "string" || !SAFE_ACTOR.test(lease.workerId) ||
        !iso(lease.expiresAt) || !Number.isSafeInteger(lease.fencingToken) ||
        (lease.fencingToken as number) < 1 ||
        context.workerId !== lease.workerId || context.fencingToken !== lease.fencingToken ||
        Date.parse(lease.expiresAt) <= Date.parse(asOf)) return reject("WORKER_LEASE_INVALID");
  }

  if (state === "rolling-back" && targetState === "failed") return reject("ROLLBACK_FAILURE_REQUIRES_ESCALATION");
  return Object.freeze({
    allowed: true, code: "TRANSITION_ALLOWED", operationId,
    from: state, to: targetState, nextVersion: (version as number) + 1,
    tenantId, actorId, occurredAt
  });
}

/** Lease renewal/claim gate. The repository must atomically increment fencingToken on every new claim. */
export function evaluateDeploymentWorkerLease(
  currentLease: unknown,
  proposedLease: unknown,
  context: unknown
) {
  const current = currentLease === null ? null : snapshotRecord(
    currentLease, ["workerId","fencingToken","expiresAt"], ["workerId","fencingToken","expiresAt"]
  );
  const proposed = snapshotRecord(
    proposedLease, ["workerId","fencingToken","expiresAt"], ["workerId","fencingToken","expiresAt"]
  );
  const trusted = snapshotRecord(
    context, ["asOf","expectedFencingToken"], ["asOf","expectedFencingToken"]
  );
  if ((currentLease !== null && !current) || !proposed || !trusted ||
      typeof proposed.workerId !== "string" || !SAFE_ACTOR.test(proposed.workerId) ||
      !Number.isSafeInteger(proposed.fencingToken) || (proposed.fencingToken as number) < 1 ||
      !iso(proposed.expiresAt) || !iso(trusted.asOf) ||
      !Number.isSafeInteger(trusted.expectedFencingToken) || (trusted.expectedFencingToken as number) < 0) {
    return reject("INVALID_LEASE_ENVELOPE");
  }
  if (current && (typeof current.workerId !== "string" || !SAFE_ACTOR.test(current.workerId) ||
      !Number.isSafeInteger(current.fencingToken) || (current.fencingToken as number) < 1 ||
      !iso(current.expiresAt))) return reject("INVALID_CURRENT_LEASE");

  const currentToken = current === null ? 0 : current.fencingToken as number;
  const expectedFencingToken = trusted.expectedFencingToken as number;
  const asOf = trusted.asOf as string;
  const proposedFencingToken = proposed.fencingToken as number;
  const proposedExpiry = proposed.expiresAt as string;
  if (currentToken !== expectedFencingToken) return reject("LEASE_VERSION_CONFLICT");
  if (current !== null && Date.parse(current.expiresAt as string) > Date.parse(asOf)) return reject("LEASE_STILL_ACTIVE");
  if (proposedFencingToken !== currentToken + 1) return reject("FENCING_TOKEN_NOT_MONOTONIC");
  if (Date.parse(proposedExpiry) <= Date.parse(asOf) ||
      Date.parse(proposedExpiry) - Date.parse(asOf) > 5 * 60 * 1000) return reject("LEASE_EXPIRY_OUT_OF_RANGE");
  return Object.freeze({
    allowed: true, code: "LEASE_CLAIM_ALLOWED", workerId: proposed.workerId,
    fencingToken: proposedFencingToken, expiresAt: proposedExpiry
  });
}
