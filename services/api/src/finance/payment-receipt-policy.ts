const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const CURRENCY = /^[A-Z]{3}$/;
const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

function plain(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !UTC_INSTANT.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) &&
    new Date(ms).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}
function identifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER.test(value);
}

/**
 * Builds receipt metadata only after a trusted payment adapter has verified
 * settlement. A boolean in this payload is not itself proof of settlement:
 * callers must derive it from a verified provider event/state transition.
 */
export function createPaymentReceipt(input: unknown) {
  if (!plain(input)) throw new TypeError("Payment receipt must be a plain object.");
  const allowed = new Set([
    "receiptId", "paymentId", "accountReference", "receiptNumber",
    "amountMinor", "currency", "settlementStatus", "settlementVerified",
    "settledAt", "issuedAt", "providerReference", "idempotencyKey"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new TypeError("Receipt contains unsupported fields.");
  }
  for (const field of ["receiptId", "paymentId", "accountReference", "receiptNumber", "providerReference", "idempotencyKey"]) {
    if (!identifier(input[field])) throw new TypeError(field + " must be a valid bounded identifier.");
  }
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new TypeError("Receipt amount must be a positive safe integer in minor units.");
  }
  if (typeof input.currency !== "string" || !CURRENCY.test(input.currency)) {
    throw new TypeError("Receipt currency must be an uppercase ISO 4217 code.");
  }
  if (input.settlementStatus !== "settled" || input.settlementVerified !== true) {
    throw new TypeError("A receipt can only be issued for a verified settled payment.");
  }
  if (!instant(input.settledAt) || !instant(input.issuedAt) ||
      Date.parse(input.issuedAt) < Date.parse(input.settledAt)) {
    throw new TypeError("Settlement and issue times must be valid UTC instants in chronological order.");
  }
  return Object.freeze({
    schemaVersion: 1,
    receiptId: input.receiptId,
    paymentId: input.paymentId,
    accountReference: input.accountReference,
    receiptNumber: input.receiptNumber,
    amountMinor: input.amountMinor,
    currency: input.currency,
    settlementStatus: "settled",
    settledAt: new Date(input.settledAt).toISOString(),
    issuedAt: new Date(input.issuedAt).toISOString(),
    providerReference: input.providerReference,
    idempotencyKey: input.idempotencyKey
  });
}
