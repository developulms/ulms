const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{15,127}$/;
const CURRENCY = /^[A-Z]{3}$/;
const PROVIDER_REFERENCE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,191}$/;

export type PaymentAttemptStatus =
  | "initiated" | "pending" | "requires_action" | "succeeded" | "failed" | "cancelled" | "refunded";

export type PaymentAttemptInput = Readonly<{
  paymentId: string;
  invoiceId: string;
  providerId: string;
  idempotencyKey: string;
  amountMinor: number;
  currency: string;
  description?: string;
}>;

export type PaymentAttempt = Readonly<{
  schemaVersion: 1;
  paymentId: string;
  invoiceId: string;
  providerId: string;
  idempotencyKey: string;
  amountMinor: number;
  currency: string;
  description?: string;
  status: "initiated";
}>;

export type NormalizedProviderOutcome = Readonly<{
  providerId: string;
  providerReference: string;
  status: "pending" | "requires_action" | "succeeded" | "failed" | "cancelled" | "refunded";
  amountMinor: number;
  currency: string;
}>;

export type PaymentAttemptState = Readonly<{
  paymentId: string;
  providerId: string;
  providerReference?: string;
  amountMinor: number;
  currency: string;
  status: PaymentAttemptStatus;
}>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function assertIdentifier(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) throw new TypeError(`${label} is invalid.`);
}

/**
 * Validates a provider-neutral payment intent. Tenant and ledger ownership
 * must come from trusted server context, not this caller-controlled payload.
 */
export function createPaymentAttemptPolicy(input: PaymentAttemptInput): PaymentAttempt {
  if (!isPlainObject(input)) throw new TypeError("Payment attempt must be a plain object.");
  const allowed = new Set(["paymentId", "invoiceId", "providerId", "idempotencyKey", "amountMinor", "currency", "description"]);
  const forbidden = new Set(["tenantId", "accountId", "studentId", "userId", "status", "roles", "permissions", "ledgerEntryId"]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key) || forbidden.has(key)) throw new TypeError("Payment attempt contains an unsupported or security-owned field.");
  }
  assertIdentifier(input.paymentId, "Payment ID");
  assertIdentifier(input.invoiceId, "Invoice ID");
  assertIdentifier(input.providerId, "Provider ID");
  if (typeof input.idempotencyKey !== "string" || !IDEMPOTENCY_KEY.test(input.idempotencyKey)) {
    throw new TypeError("A valid payment idempotency key is required.");
  }
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new TypeError("Payment amount must be a positive safe integer in minor currency units.");
  }
  if (typeof input.currency !== "string" || !CURRENCY.test(input.currency)) {
    throw new TypeError("Currency must be an uppercase three-letter ISO 4217 code.");
  }
  if (input.description !== undefined &&
      (typeof input.description !== "string" || input.description.trim().length === 0 || input.description.length > 500)) {
    throw new TypeError("Payment description must be non-empty text of at most 500 characters.");
  }
  const attempt: {
    schemaVersion: 1; paymentId: string; invoiceId: string; providerId: string;
    idempotencyKey: string; amountMinor: number; currency: string;
    description?: string; status: "initiated";
  } = {
    schemaVersion: 1,
    paymentId: input.paymentId,
    invoiceId: input.invoiceId,
    providerId: input.providerId,
    idempotencyKey: input.idempotencyKey,
    amountMinor: input.amountMinor,
    currency: input.currency,
    status: "initiated"
  };
  if (input.description !== undefined) attempt.description = input.description.trim();
  return Object.freeze(attempt);
}

/**
 * Checks a normalized provider adapter result against an existing attempt.
 * Invoke only after provider authentication/signature verification. This
 * function does not authenticate providers, reserve idempotency keys or post
 * ledger entries.
 */
export function validateProviderPaymentOutcome(
  current: PaymentAttemptState,
  outcome: NormalizedProviderOutcome
): Readonly<PaymentAttemptState> {
  if (!isPlainObject(current) || !isPlainObject(outcome)) throw new TypeError("Payment state and provider outcome must be plain objects.");
  assertIdentifier(current.paymentId, "Payment ID");
  assertIdentifier(current.providerId, "Current provider ID");
  assertIdentifier(outcome.providerId, "Outcome provider ID");
  if (current.providerId !== outcome.providerId) throw new Error("Provider identity does not match the payment attempt.");
  if (!Number.isSafeInteger(current.amountMinor) || current.amountMinor <= 0 ||
      !Number.isSafeInteger(outcome.amountMinor) || outcome.amountMinor <= 0 ||
      current.amountMinor !== outcome.amountMinor) throw new Error("Provider outcome amount does not match the payment attempt.");
  if (typeof current.currency !== "string" || !CURRENCY.test(current.currency) ||
      outcome.currency !== current.currency) throw new Error("Provider outcome currency does not match the payment attempt.");
  if (typeof outcome.providerReference !== "string" || !PROVIDER_REFERENCE.test(outcome.providerReference)) {
    throw new TypeError("Provider transaction reference is invalid.");
  }
  const allowed: Record<PaymentAttemptStatus, readonly string[]> = {
    initiated: ["pending", "requires_action", "succeeded", "failed", "cancelled"],
    pending: ["requires_action", "succeeded", "failed", "cancelled"],
    requires_action: ["pending", "succeeded", "failed", "cancelled"],
    succeeded: ["refunded"],
    failed: [],
    cancelled: [],
    refunded: []
  };
  if (!allowed[current.status]?.includes(outcome.status)) {
    throw new Error("Provider outcome is not an allowed payment state transition.");
  }
  if (current.providerReference && current.providerReference !== outcome.providerReference) {
    throw new Error("Provider transaction reference cannot change after assignment.");
  }
  return Object.freeze({
    paymentId: current.paymentId,
    providerId: current.providerId,
    providerReference: outcome.providerReference,
    amountMinor: current.amountMinor,
    currency: current.currency,
    status: outcome.status
  });
}
