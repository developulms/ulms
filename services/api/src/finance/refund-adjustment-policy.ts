import { types as utilTypes } from "node:util";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const CURRENCY = /^[A-Z]{3}$/;
// Canonical UTC: whole seconds or exactly millisecond precision; no offsets or variable precision.
const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const REASONS = new Set(["duplicate_payment", "overpayment", "withdrawal", "service_failure", "approved_exception"]);

/**
 * Copy only own data properties from a plain record. This prevents getters from
 * executing during validation and converts hostile Proxy reflection failures
 * into ordinary validation errors rather than leaking arbitrary exceptions.
 */
function snapshotPlainRecord(value: unknown, label: string): Record<string, unknown> {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError(label + " must be a plain object.");
    }
    if (utilTypes.isProxy(value)) throw new TypeError(label + " could not be safely inspected.");
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError(label + " must be a plain object.");
    }
    const snapshot: Record<string, unknown> = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") throw new TypeError(label + " contains unsupported symbol fields.");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new TypeError(label + " must contain only enumerable data properties.");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof TypeError && /must be|must contain|contains unsupported/.test(error.message)) throw error;
    throw new TypeError(label + " could not be safely inspected.");
  }
}

function id(value: unknown): value is string { return typeof value === "string" && IDENTIFIER.test(value); }
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !UTC_INSTANT.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}

/** Context must be assembled by the trusted payment/ledger service, not a browser payload. */
export function createRefundRequest(input: unknown, paymentContext: unknown) {
  const request = snapshotPlainRecord(input, "Refund request");
  const payment = snapshotPlainRecord(paymentContext, "Payment context");
  const allowed = new Set(["refundId", "paymentId", "learnerId", "accountReference", "amountMinor", "currency", "reasonCode", "reason", "requestedAt", "idempotencyKey"]);
  if (Object.keys(request).some(k => !allowed.has(k))) throw new TypeError("Refund request contains unsupported fields.");
  for (const field of ["refundId", "paymentId", "learnerId", "accountReference", "idempotencyKey"]) {
    if (!id(request[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (!Number.isSafeInteger(request.amountMinor) || (request.amountMinor as number) <= 0) throw new TypeError("Refund amount must be a positive safe integer in minor units.");
  if (!CURRENCY.test(typeof request.currency === "string" ? request.currency : "")) throw new TypeError("Refund currency must be an uppercase ISO 4217 code.");
  if (!id(payment.paymentId) || payment.paymentId !== request.paymentId) throw new TypeError("Refund payment must match the trusted original payment context.");
  if (!id(payment.learnerId) || payment.learnerId !== request.learnerId) throw new TypeError("Refund learner must match the trusted original payment context.");
  if (!id(payment.accountReference) || payment.accountReference !== request.accountReference) throw new TypeError("Refund account must match the trusted original payment context.");
  if (payment.paymentStatus !== "settled") throw new TypeError("Refunds require a settled original payment.");
  if (payment.currency !== request.currency) throw new TypeError("Refund currency must match the original payment.");
  if (!Number.isSafeInteger(payment.remainingRefundableMinor) || (payment.remainingRefundableMinor as number) < 0) {
    throw new TypeError("Trusted remaining refundable balance is invalid.");
  }
  if ((request.amountMinor as number) > (payment.remainingRefundableMinor as number)) throw new TypeError("Refund exceeds the remaining refundable balance.");
  if (typeof request.reasonCode !== "string" || !REASONS.has(request.reasonCode)) throw new TypeError("Refund reason code is unsupported.");
  if (typeof request.reason !== "string" || request.reason.trim().length < 8 || request.reason.trim().length > 500 ||
      /[\u0000-\u001f\u007f]/.test(request.reason)) throw new TypeError("Refund rationale must be bounded and explanatory.");
  if (!instant(request.requestedAt)) throw new TypeError("Refund request time must be a canonical UTC instant.");
  return Object.freeze({
    schemaVersion: 1, refundId: request.refundId, paymentId: request.paymentId,
    learnerId: request.learnerId, accountReference: request.accountReference,
    amountMinor: request.amountMinor, currency: request.currency,
    reasonCode: request.reasonCode, reason: request.reason.trim(),
    requestedAt: new Date(request.requestedAt).toISOString(),
    idempotencyKey: request.idempotencyKey, status: "draft"
  });
}
export function validateRefundApproval(input: unknown) {
  const approval = snapshotPlainRecord(input, "Refund approval evidence");
  const allowed = new Set(["refundId", "requesterId", "approverId", "approvedAt", "authorizationReference", "auditReference"]);
  if (Object.keys(approval).some(k => !allowed.has(k))) throw new TypeError("Refund approval evidence contains unsupported fields.");
  for (const field of ["refundId", "requesterId", "approverId", "authorizationReference", "auditReference"]) {
    if (!id(approval[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (approval.requesterId === approval.approverId) throw new TypeError("Refund requester and approver must be different people.");
  if (!instant(approval.approvedAt)) throw new TypeError("Approval timestamp must be a canonical UTC instant.");
  return Object.freeze({ schemaVersion: 1, ...approval });
}
