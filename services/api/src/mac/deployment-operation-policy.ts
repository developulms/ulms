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
function record(value: unknown): value is Record<string, any> { return value !== null && typeof value === "object" && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null); }
function iso(value: unknown): value is string { if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false; const n=Date.parse(value); return Number.isFinite(n) && new Date(n).toISOString().replace(/\.000Z$/,"Z")===value.replace(/\.000Z$/,"Z"); }
function reject(code: string) { return Object.freeze({ allowed:false, code }); }

/** Pure transition gate. Persistence must enforce compare-and-swap on operation version. */
export function evaluateDeploymentOperationTransition(operation: Record<string, any>, request: Record<string, any>, trustedContext: Record<string, any>) {
  if (!record(operation) || !record(request) || !record(trustedContext)) throw new TypeError("Operation, request and trusted context must be plain objects.");
  const allowedOperation=["operationId","tenantId","state","version","idempotencyKey","createdAt","updatedAt","lease","payload","history"];
  const allowedRequest=["targetState","expectedVersion","idempotencyKey","actorId","occurredAt","reason"];
  const allowedContext=["tenantId","asOf","workerId","fencingToken"];
  if (Object.keys(operation).some(k=>!allowedOperation.includes(k)) || Object.keys(request).some(k=>!allowedRequest.includes(k)) || Object.keys(trustedContext).some(k=>!allowedContext.includes(k))) throw new TypeError("Unsupported deployment operation field.");
  if (!ID.test(operation.operationId) || typeof operation.tenantId!=="string" || !SAFE_ACTOR.test(operation.tenantId) ||
      !STATES.has(operation.state) || !Number.isSafeInteger(operation.version) || operation.version<0 ||
      !ID.test(operation.idempotencyKey) || !iso(operation.createdAt) || !iso(operation.updatedAt) ||
      !STATES.has(request.targetState) || !Number.isSafeInteger(request.expectedVersion) ||
      !ID.test(request.idempotencyKey) || !SAFE_ACTOR.test(request.actorId) || !iso(request.occurredAt) ||
      typeof request.reason!=="string" || request.reason.trim().length<8 || request.reason.length>500 ||
      trustedContext.tenantId!==operation.tenantId || !iso(trustedContext.asOf)) return reject("INVALID_OPERATION_ENVELOPE");
  if (request.expectedVersion!==operation.version) return reject("VERSION_CONFLICT");
  if (request.idempotencyKey!==operation.idempotencyKey) return reject("IDEMPOTENCY_KEY_MISMATCH");
  if (Date.parse(request.occurredAt)>Date.parse(trustedContext.asOf) || Date.parse(request.occurredAt)<Date.parse(operation.updatedAt)) return reject("INVALID_TRANSITION_TIME");
  if (TERMINAL.has(operation.state)) return reject("TERMINAL_STATE_IMMUTABLE");
  if (!TRANSITIONS[operation.state].has(request.targetState)) return reject("TRANSITION_NOT_ALLOWED");
  if (operation.state==="queued" && request.targetState==="executing") {
    const lease=operation.lease;
    if (!record(lease) || !SAFE_ACTOR.test(lease.workerId) || !iso(lease.expiresAt) ||
        !Number.isSafeInteger(lease.fencingToken) || lease.fencingToken<1 ||
        trustedContext.workerId!==lease.workerId || trustedContext.fencingToken!==lease.fencingToken ||
        Date.parse(lease.expiresAt)<=Date.parse(trustedContext.asOf)) return reject("WORKER_LEASE_INVALID");
  }
  if (operation.state==="rolling-back" && request.targetState==="failed") return reject("ROLLBACK_FAILURE_REQUIRES_ESCALATION");
  return Object.freeze({allowed:true,code:"TRANSITION_ALLOWED",operationId:operation.operationId,
    from:operation.state,to:request.targetState,nextVersion:operation.version+1,
    tenantId:operation.tenantId,actorId:request.actorId,occurredAt:request.occurredAt});
}

/** Lease renewal/claim gate. The repository must atomically increment fencingToken on every new claim. */
export function evaluateDeploymentWorkerLease(currentLease: Record<string, any> | null, proposedLease: Record<string, any>, context: Record<string, any>) {
  if (!record(proposedLease) || !record(context) || Object.keys(proposedLease).some(k=>!["workerId","fencingToken","expiresAt"].includes(k)) ||
      Object.keys(context).some(k=>!["asOf","expectedFencingToken"].includes(k)) ||
      !SAFE_ACTOR.test(proposedLease.workerId) || !Number.isSafeInteger(proposedLease.fencingToken) ||
      proposedLease.fencingToken<1 || !iso(proposedLease.expiresAt) || !iso(context.asOf) ||
      !Number.isSafeInteger(context.expectedFencingToken) || context.expectedFencingToken<0) return reject("INVALID_LEASE_ENVELOPE");
  if (currentLease !== null && (!record(currentLease) ||
      Object.keys(currentLease).some(k=>!["workerId","fencingToken","expiresAt"].includes(k)) ||
      !SAFE_ACTOR.test(currentLease.workerId) || !Number.isSafeInteger(currentLease.fencingToken) ||
      currentLease.fencingToken<1 || !iso(currentLease.expiresAt))) return reject("INVALID_CURRENT_LEASE");
  const currentToken=currentLease===null?0:currentLease.fencingToken;
  if (currentToken!==context.expectedFencingToken) return reject("LEASE_VERSION_CONFLICT");
  if (currentLease !== null && Date.parse(currentLease.expiresAt)>Date.parse(context.asOf)) return reject("LEASE_STILL_ACTIVE");
  if (proposedLease.fencingToken!==currentToken+1) return reject("FENCING_TOKEN_NOT_MONOTONIC");
  if (Date.parse(proposedLease.expiresAt)<=Date.parse(context.asOf) || Date.parse(proposedLease.expiresAt)-Date.parse(context.asOf)>5*60*1000) return reject("LEASE_EXPIRY_OUT_OF_RANGE");
  return Object.freeze({allowed:true,code:"LEASE_CLAIM_ALLOWED",workerId:proposedLease.workerId,fencingToken:proposedLease.fencingToken,expiresAt:proposedLease.expiresAt});
}

/** Renewal gate: only the current lease owner may extend an unexpired lease. */
export function evaluateDeploymentWorkerLeaseRenewal(
  currentLease: Record<string, any>,
  request: Record<string, any>,
  context: Record<string, any>
) {
  if (!record(currentLease) || !record(request) || !record(context) ||
      Object.keys(currentLease).some(k => !["workerId", "fencingToken", "expiresAt"].includes(k)) ||
      Object.keys(request).some(k => !["workerId", "fencingToken", "expiresAt"].includes(k)) ||
      Object.keys(context).some(k => !["asOf"].includes(k)) ||
      !SAFE_ACTOR.test(currentLease.workerId) || !Number.isSafeInteger(currentLease.fencingToken) ||
      currentLease.fencingToken < 1 || !iso(currentLease.expiresAt) ||
      !SAFE_ACTOR.test(request.workerId) || !Number.isSafeInteger(request.fencingToken) ||
      request.fencingToken < 1 || !iso(request.expiresAt) || !iso(context.asOf)) {
    return reject("INVALID_LEASE_RENEWAL_ENVELOPE");
  }
  if (request.workerId !== currentLease.workerId || request.fencingToken !== currentLease.fencingToken) {
    return reject("LEASE_OWNER_OR_FENCE_MISMATCH");
  }
  const now = Date.parse(context.asOf);
  const previousExpiry = Date.parse(currentLease.expiresAt);
  const nextExpiry = Date.parse(request.expiresAt);
  if (previousExpiry <= now) return reject("LEASE_EXPIRED");
  if (nextExpiry <= previousExpiry || nextExpiry - now > 5 * 60 * 1000) {
    return reject("LEASE_RENEWAL_EXPIRY_OUT_OF_RANGE");
  }
  return Object.freeze({
    allowed: true,
    code: "LEASE_RENEWAL_ALLOWED",
    workerId: currentLease.workerId,
    fencingToken: currentLease.fencingToken,
    expiresAt: request.expiresAt
  });
}
