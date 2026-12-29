import { types as utilTypes } from "node:util";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{15,127}$/;
const ISO_4217_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const CURRENCY = (value: unknown): value is string => typeof value === "string" && ISO_4217_CURRENCIES.has(value);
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

function snapshotRecord(value: unknown, label: string): Record<string, unknown> {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError(label + " must be a plain object.");
    if (utilTypes.isProxy(value)) throw new TypeError(label + " could not be safely inspected.");
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError(label + " must be a plain object.");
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

function assertIdentifier(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) throw new TypeError(`${label} is invalid.`);
}

/**
 * Validates a provider-neutral payment intent. Tenant and ledger ownership
 * must come from trusted server context, not this caller-controlled payload.
 */
export function createPaymentAttemptPolicy(input: PaymentAttemptInput): PaymentAttempt {
  const data = snapshotRecord(input, "Payment attempt") as unknown as PaymentAttemptInput;
  const allowed = new Set(["paymentId", "invoiceId", "providerId", "idempotencyKey", "amountMinor", "currency", "description"]);
  const forbidden = new Set(["tenantId", "accountId", "studentId", "userId", "status", "roles", "permissions", "ledgerEntryId"]);
  for (const key of Object.keys(data)) {
    if (!allowed.has(key) || forbidden.has(key)) throw new TypeError("Payment attempt contains an unsupported or security-owned field.");
  }
  assertIdentifier(data.paymentId, "Payment ID");
  assertIdentifier(data.invoiceId, "Invoice ID");
  assertIdentifier(data.providerId, "Provider ID");
  if (typeof data.idempotencyKey !== "string" || !IDEMPOTENCY_KEY.test(data.idempotencyKey)) {
    throw new TypeError("A valid payment idempotency key is required.");
  }
  if (!Number.isSafeInteger(data.amountMinor) || data.amountMinor <= 0) {
    throw new TypeError("Payment amount must be a positive safe integer in minor currency units.");
  }
  if (!CURRENCY.test(data.currency)) {
    throw new TypeError("Currency must be an uppercase three-letter ISO 4217 code.");
  }
  if (data.description !== undefined &&
      (typeof data.description !== "string" || data.description.trim().length === 0 || data.description.length > 500)) {
    throw new TypeError("Payment description must be non-empty text of at most 500 characters.");
  }
  const attempt: {
    schemaVersion: 1; paymentId: string; invoiceId: string; providerId: string;
    idempotencyKey: string; amountMinor: number; currency: string;
    description?: string; status: "initiated";
  } = {
    schemaVersion: 1,
    paymentId: data.paymentId,
    invoiceId: data.invoiceId,
    providerId: data.providerId,
    idempotencyKey: data.idempotencyKey,
    amountMinor: data.amountMinor,
    currency: data.currency,
    status: "initiated"
  };
  if (data.description !== undefined) attempt.description = data.description.trim();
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
  const state = snapshotRecord(current, "Payment state") as unknown as PaymentAttemptState;
  const result = snapshotRecord(outcome, "Provider outcome") as unknown as NormalizedProviderOutcome;
  const stateAllowed = new Set(["paymentId", "providerId", "providerReference", "amountMinor", "currency", "status"]);
  const outcomeAllowed = new Set(["providerId", "providerReference", "status", "amountMinor", "currency"]);
  if (Object.keys(state).some(key => !stateAllowed.has(key)) || Object.keys(result).some(key => !outcomeAllowed.has(key))) {
    throw new TypeError("Payment state or provider outcome contains unsupported fields.");
  }
  assertIdentifier(state.paymentId, "Payment ID");
  assertIdentifier(state.providerId, "Current provider ID");
  assertIdentifier(result.providerId, "Outcome provider ID");
  if (state.providerId !== result.providerId) throw new Error("Provider identity does not match the payment attempt.");
  if (!Number.isSafeInteger(state.amountMinor) || state.amountMinor <= 0 ||
      !Number.isSafeInteger(result.amountMinor) || result.amountMinor <= 0 ||
      state.amountMinor !== result.amountMinor) throw new Error("Provider outcome amount does not match the payment attempt.");
  if (!CURRENCY(state.currency) ||
      result.currency !== state.currency) throw new Error("Provider outcome currency does not match the payment attempt.");
  if (typeof result.providerReference !== "string" || !PROVIDER_REFERENCE.test(result.providerReference)) {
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
  if (!allowed[state.status]?.includes(result.status)) {
    throw new Error("Provider outcome is not an allowed payment state transition.");
  }
  if (state.providerReference && state.providerReference !== result.providerReference) {
    throw new Error("Provider transaction reference cannot change after assignment.");
  }
  return Object.freeze({
    paymentId: state.paymentId,
    providerId: state.providerId,
    providerReference: result.providerReference,
    amountMinor: state.amountMinor,
    currency: state.currency,
    status: result.status
  });
}
