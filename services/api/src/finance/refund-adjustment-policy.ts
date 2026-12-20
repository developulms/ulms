const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const CURRENCY = /^[A-Z]{3}$/;
const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const REASONS = new Set(["duplicate_payment", "overpayment", "withdrawal", "service_failure", "approved_exception"]);
function plain(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function id(value: unknown): value is string { return typeof value === "string" && IDENTIFIER.test(value); }
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !UTC_INSTANT.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}
/** Context must be assembled by the trusted payment/ledger service, not a browser payload. */
export function createRefundRequest(input: unknown, paymentContext: unknown) {
  if (!plain(input) || !plain(paymentContext)) throw new TypeError("Refund request and payment context must be plain objects.");
  const allowed = new Set(["refundId", "paymentId", "learnerId", "accountReference", "amountMinor", "currency", "reasonCode", "reason", "requestedAt", "idempotencyKey"]);
  if (Object.keys(input).some(k => !allowed.has(k))) throw new TypeError("Refund request contains unsupported fields.");
  for (const field of ["refundId", "paymentId", "learnerId", "accountReference", "idempotencyKey"]) {
    if (!id(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) throw new TypeError("Refund amount must be a positive safe integer in minor units.");
  if (!CURRENCY.test(input.currency ?? "")) throw new TypeError("Refund currency must be an uppercase ISO 4217 code.");
  if (paymentContext.paymentStatus !== "settled") throw new TypeError("Refunds require a settled original payment.");
  if (paymentContext.currency !== input.currency) throw new TypeError("Refund currency must match the original payment.");
  if (!Number.isSafeInteger(paymentContext.remainingRefundableMinor) || paymentContext.remainingRefundableMinor < 0) {
    throw new TypeError("Trusted remaining refundable balance is invalid.");
  }
  if (input.amountMinor > paymentContext.remainingRefundableMinor) throw new TypeError("Refund exceeds the remaining refundable balance.");
  if (!REASONS.has(input.reasonCode)) throw new TypeError("Refund reason code is unsupported.");
  if (typeof input.reason !== "string" || input.reason.trim().length < 8 || input.reason.trim().length > 500 ||
      /[\u0000-\u001f\u007f]/.test(input.reason)) throw new TypeError("Refund rationale must be bounded and explanatory.");
  if (!instant(input.requestedAt)) throw new TypeError("Refund request time must be a valid UTC instant.");
  return Object.freeze({
    schemaVersion: 1, refundId: input.refundId, paymentId: input.paymentId,
    learnerId: input.learnerId, accountReference: input.accountReference,
    amountMinor: input.amountMinor, currency: input.currency,
    reasonCode: input.reasonCode, reason: input.reason.trim(),
    requestedAt: new Date(input.requestedAt).toISOString(),
    idempotencyKey: input.idempotencyKey, status: "draft"
  });
}
export function validateRefundApproval(input: unknown) {
  if (!plain(input)) throw new TypeError("Refund approval evidence must be a plain object.");
  const allowed = new Set(["refundId", "requesterId", "approverId", "approvedAt", "authorizationReference", "auditReference"]);
  if (Object.keys(input).some(k => !allowed.has(k))) throw new TypeError("Refund approval evidence contains unsupported fields.");
  for (const field of ["refundId", "requesterId", "approverId", "authorizationReference", "auditReference"]) {
    if (!id(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (input.requesterId === input.approverId) throw new TypeError("Refund requester and approver must be different people.");
  if (!instant(input.approvedAt)) throw new TypeError("Approval timestamp must be a valid UTC instant.");
  return Object.freeze({ schemaVersion: 1, ...input });
}
