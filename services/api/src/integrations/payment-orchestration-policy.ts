const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const CURRENCY = /^[A-Z]{3}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EVENT_TYPES = new Set(["pending", "succeeded", "failed", "cancelled", "expired"]);
const TERMINAL = new Set(["succeeded", "failed", "cancelled", "expired"]);
const TRANSITIONS: Readonly<Record<string, ReadonlySet<string>>> = Object.freeze({
  created: new Set(["pending", "succeeded", "failed", "cancelled", "expired"]),
  pending: new Set(["succeeded", "failed", "cancelled", "expired"]),
  succeeded: new Set<string>(),
  failed: new Set<string>(),
  cancelled: new Set<string>(),
  expired: new Set<string>()
});
function plain(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function date(value: unknown, label: string): Date {
  if (typeof value !== "string" || value.length > 40 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) {
    throw new TypeError(label + " must be a canonical UTC timestamp.");
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) throw new TypeError(label + " is invalid.");
  return parsed;
}
function assertId(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) throw new TypeError(label + " is invalid.");
}
export type PaymentAttemptStatus = "created" | "pending" | "succeeded" | "failed" | "cancelled" | "expired";
export type PaymentAttempt = Readonly<{
  schemaVersion: 1; attemptId: string; tenantId: string; invoiceId: string;
  providerAdapterId: string; idempotencyKey: string; amountMinor: number;
  currency: string; expiresAt: string; status: PaymentAttemptStatus;
  providerReference?: string; lastEventId?: string; eventIds: readonly string[];
}>;
export type VerifiedPaymentProviderEvent = Readonly<{
  eventId: string; tenantId: string; providerAdapterId: string;
  attemptId: string; providerReference?: string;
  eventType: "pending" | "succeeded" | "failed" | "cancelled" | "expired";
  occurredAt: string; verificationReference: string;
}>;
/**
 * Creates a bounded payment attempt intent. This policy does not call a provider,
 * reserve funds, mutate a ledger, or assert that a payment has been received.
 */
export function createPaymentAttempt(input: unknown): PaymentAttempt {
  if (!plain(input)) throw new TypeError("Payment attempt must be a plain object.");
  const allowed = new Set(["attemptId", "tenantId", "invoiceId", "providerAdapterId", "idempotencyKey", "amountMinor", "currency", "expiresAt"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Payment attempt contains unsupported fields.");
  for (const field of ["attemptId", "tenantId", "invoiceId", "providerAdapterId"] as const) assertId(input[field], field);
  if (typeof input.idempotencyKey !== "string" || !UUID.test(input.idempotencyKey)) throw new TypeError("Payment idempotency key must be a UUID.");
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) throw new TypeError("Payment amount must be a positive safe integer in minor units.");
  if (typeof input.currency !== "string" || !CURRENCY.test(input.currency)) throw new TypeError("Payment currency must be an uppercase ISO 4217 code.");
  const expiresAt = date(input.expiresAt, "Payment expiry");
  if (expiresAt.getTime() <= Date.now()) throw new TypeError("Payment attempt expiry must be in the future.");
  return Object.freeze({
    schemaVersion: 1, attemptId: input.attemptId, tenantId: input.tenantId,
    invoiceId: input.invoiceId, providerAdapterId: input.providerAdapterId,
    idempotencyKey: input.idempotencyKey, amountMinor: input.amountMinor,
    currency: input.currency, expiresAt: expiresAt.toISOString(),
    status: "created" as const, eventIds: Object.freeze([])
  });
}
/**
 * Applies an event only after the caller has authenticated the provider callback
 * and durably deduplicated it. Verification reference is retained as provenance;
 * this pure function is not a signature verifier or a ledger-posting operation.
 */
export function applyVerifiedPaymentProviderEvent(attempt: PaymentAttempt, input: unknown): PaymentAttempt {
  if (!attempt || attempt.schemaVersion !== 1 || !plain(input)) throw new TypeError("A valid payment attempt and provider event are required.");
  const allowed = new Set(["eventId", "tenantId", "providerAdapterId", "attemptId", "providerReference", "eventType", "occurredAt", "verificationReference"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Provider event contains unsupported fields.");
  for (const field of ["eventId", "tenantId", "providerAdapterId", "attemptId", "verificationReference"] as const) assertId(input[field], field);
  if (input.providerReference !== undefined && input.providerReference !== "") assertId(input.providerReference, "providerReference");
  if (!UUID.test(input.eventId)) throw new TypeError("Provider event identifier must be a UUID.");
  if (input.tenantId !== attempt.tenantId || input.providerAdapterId !== attempt.providerAdapterId || input.attemptId !== attempt.attemptId) {
    throw new TypeError("Provider event does not belong to this tenant, adapter and payment attempt.");
  }
  if (typeof input.eventType !== "string" || !EVENT_TYPES.has(input.eventType)) throw new TypeError("Provider payment event type is unsupported.");
  const occurredAt = date(input.occurredAt, "Provider event time");
  if (occurredAt.getTime() > Date.now() + 5 * 60_000) throw new TypeError("Provider event time is implausibly in the future.");
  if (attempt.eventIds.includes(input.eventId)) return attempt;
  if (TERMINAL.has(attempt.status)) throw new TypeError("A terminal payment attempt cannot transition again.");
  if (!TRANSITIONS[attempt.status]?.has(input.eventType)) throw new TypeError("Payment attempt transition is not permitted.");
  if (occurredAt.getTime() > Date.parse(attempt.expiresAt) && input.eventType !== "expired") {
    throw new TypeError("An event after attempt expiry cannot confirm payment.");
  }
  if (input.eventType === "succeeded" && (typeof input.providerReference !== "string" || !input.providerReference.trim())) throw new TypeError("A provider reference is required for successful payment confirmation.");
  return Object.freeze({
    ...attempt,
    status: input.eventType as PaymentAttemptStatus,
    ...(input.providerReference ? { providerReference: input.providerReference } : {}),
    lastEventId: input.eventId,
    eventIds: Object.freeze([...attempt.eventIds, input.eventId])
  });
}
