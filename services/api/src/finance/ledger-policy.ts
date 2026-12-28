import { BadRequestException } from "@nestjs/common";
import { types as utilTypes } from "node:util";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;
const CURRENCY_SHAPE = /^[A-Z]{3}$/;

export type LedgerSide = "debit" | "credit";

export interface LedgerPostingInput {
  readonly accountId: string;
  readonly side: LedgerSide;
  readonly amountMinor: number;
  readonly currency: string;
  readonly memo?: string;
}

export interface LedgerPosting {
  readonly accountId: string;
  readonly side: LedgerSide;
  readonly amountMinor: number;
  readonly currency: string;
  readonly memo?: string;
}

export interface BalancedLedgerEntry {
  readonly tenantId: string;
  readonly idempotencyKey: string;
  readonly currency: string;
  readonly postings: readonly LedgerPosting[];
  readonly debitTotalMinor: number;
  readonly creditTotalMinor: number;
}

function fail(message: string): never {
  throw new BadRequestException(message);
}

function strictRecord(value: unknown, allowed: readonly string[], required: readonly string[], field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value) || utilTypes.isProxy(value)) fail(field + " must be a plain object.");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) fail(field + " must be a plain object.");
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) fail(field + " contains unsupported fields.");
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor)) fail(field + " cannot contain accessor properties.");
  }
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) fail(field + "." + key + " is required.");
  }
  return value as Record<string, unknown>;
}

function strictDenseArray(value: unknown, field: string): asserts value is unknown[] {
  if (!Array.isArray(value) || utilTypes.isProxy(value) ||
      Object.getPrototypeOf(value) !== Array.prototype ||
      Reflect.ownKeys(value).length !== value.length + 1) {
    fail(field + " must be a dense native array.");
  }
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      fail(field + " must contain only indexed data values.");
    }
  }
}

function identifier(value: unknown, field: string): string {
  if (typeof value !== "string" || !IDENTIFIER.test(value) || value.trim() !== value) {
    fail(field + " must be a valid identifier.");
  }
  return value;
}

/**
 * Validates and canonicalizes a balanced, single-currency journal entry.
 * The tenant ID is supplied separately by the trusted service boundary, never by the client payload.
 * Amounts are positive integer minor units. ISO 4217 membership and minor-unit exponent
 * must be resolved from the tenant's PLT-006 currency registry before calling this policy.
 *
 * This pure policy does not reserve idempotency keys or persist financial records. The
 * transactional service must reserve the tenant-scoped key, persist immutable postings,
 * and append audit/outbox records in one replica-set transaction.
 */
export function createBalancedLedgerEntry(input: unknown, trustedTenantId: unknown): BalancedLedgerEntry {
  const tenantId = identifier(trustedTenantId, "trustedTenantId");
  const source = strictRecord(input, ["idempotencyKey", "postings"], ["idempotencyKey", "postings"], "ledger entry");
  if (typeof source.idempotencyKey !== "string" || !IDEMPOTENCY_KEY.test(source.idempotencyKey)) {
    fail("A valid ledger idempotency key is required.");
  }
  strictDenseArray(source.postings, "Ledger postings");
  if (source.postings.length < 2 || source.postings.length > 100) {
    fail("A ledger entry must contain between 2 and 100 postings.");
  }

  let currency: string | undefined;
  let debitTotalMinor = 0;
  let creditTotalMinor = 0;

  const postings = source.postings.map((value, index): LedgerPosting => {
    const posting = strictRecord(
      value,
      ["accountId", "side", "amountMinor", "currency", "memo"],
      ["accountId", "side", "amountMinor", "currency"],
      "postings[" + index + "]"
    );
    const accountId = identifier(posting.accountId, "posting.accountId");
    if (posting.side !== "debit" && posting.side !== "credit") {
      fail("Each posting must have a debit or credit side.");
    }
    if (!Number.isSafeInteger(posting.amountMinor) || (posting.amountMinor as number) <= 0) {
      fail("Posting amounts must be positive safe integers in minor units.");
    }
    if (typeof posting.currency !== "string" || !CURRENCY_SHAPE.test(posting.currency)) {
      fail("Posting currency must have a three-letter uppercase ISO 4217 shape.");
    }
    if (currency && currency !== posting.currency) fail("A journal entry cannot mix currencies.");
    currency = posting.currency;

    let memo: string | undefined;
    if (posting.memo !== undefined) {
      if (typeof posting.memo !== "string" || posting.memo.trim().length > 500) {
        fail("Posting memo must be a string of at most 500 characters.");
      }
      memo = posting.memo.trim() || undefined;
    }

    if (posting.side === "debit") debitTotalMinor += posting.amountMinor as number;
    else creditTotalMinor += posting.amountMinor as number;
    if (!Number.isSafeInteger(debitTotalMinor) || !Number.isSafeInteger(creditTotalMinor)) {
      fail("Ledger totals exceed the safe integer range.");
    }

    return Object.freeze({
      accountId,
      side: posting.side,
      amountMinor: posting.amountMinor as number,
      currency: posting.currency,
      ...(memo ? { memo } : {})
    });
  });

  if (debitTotalMinor !== creditTotalMinor) {
    fail("Ledger entry is not balanced: debits must equal credits.");
  }

  return Object.freeze({
    tenantId,
    idempotencyKey: source.idempotencyKey,
    currency: currency!,
    postings: Object.freeze(postings),
    debitTotalMinor,
    creditTotalMinor
  });
}


export interface LedgerReversal {
  readonly originalEntryId: string;
  readonly reason: string;
  readonly entry: BalancedLedgerEntry;
}

/**
 * Builds a compensating journal entry that exactly reverses an existing balanced entry.
 * This policy does not prove that the original entry is posted, unreversed or persisted;
 * the transactional service must load it by tenant and ID, enforce one-time reversal,
 * reserve the new idempotency key, and persist the reversal plus audit/outbox atomically.
 */
export function createLedgerReversal(
  originalInput: unknown,
  trustedTenantId: unknown,
  reversalInput: unknown
): LedgerReversal {
  const tenantId = identifier(trustedTenantId, "trustedTenantId");
  const original = strictRecord(
    originalInput,
    ["tenantId", "idempotencyKey", "postings", "currency", "debitTotalMinor", "creditTotalMinor"],
    ["tenantId", "idempotencyKey", "postings"],
    "original ledger entry"
  );
  if (original.tenantId !== tenantId) fail("Original ledger entry belongs to a different tenant.");
  const validatedOriginal = createBalancedLedgerEntry(
    { idempotencyKey: original.idempotencyKey, postings: original.postings },
    tenantId
  );
  if ((original.currency !== undefined && original.currency !== validatedOriginal.currency) ||
      (original.debitTotalMinor !== undefined && original.debitTotalMinor !== validatedOriginal.debitTotalMinor) ||
      (original.creditTotalMinor !== undefined && original.creditTotalMinor !== validatedOriginal.creditTotalMinor)) {
    fail("Original ledger entry totals or currency do not match its postings.");
  }
  const request = strictRecord(
    reversalInput,
    ["originalEntryId", "idempotencyKey", "reason"],
    ["originalEntryId", "idempotencyKey", "reason"],
    "ledger reversal"
  );
  const originalEntryId = identifier(request.originalEntryId, "originalEntryId");
  if (typeof request.idempotencyKey !== "string" ||
      !IDEMPOTENCY_KEY.test(request.idempotencyKey) ||
      request.idempotencyKey === validatedOriginal.idempotencyKey) {
    fail("A distinct valid reversal idempotency key is required.");
  }
  if (typeof request.reason !== "string" ||
      request.reason.trim().length < 8 ||
      request.reason.trim().length > 500) {
    fail("A ledger reversal reason must contain between 8 and 500 characters.");
  }
  const entry = createBalancedLedgerEntry({
    idempotencyKey: request.idempotencyKey,
    postings: validatedOriginal.postings.map(posting => ({
      accountId: posting.accountId,
      side: posting.side === "debit" ? "credit" : "debit",
      amountMinor: posting.amountMinor,
      currency: posting.currency,
      ...(posting.memo ? { memo: posting.memo } : {})
    }))
  }, tenantId);
  return Object.freeze({
    originalEntryId,
    reason: request.reason.trim(),
    entry
  });
}
