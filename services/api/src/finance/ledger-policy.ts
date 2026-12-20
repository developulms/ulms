export type LedgerSide = "debit" | "credit";

export interface LedgerPostingInput {
  accountId: string;
  side: LedgerSide;
  amountMinor: number;
  currency: string;
  memo?: string;
}

export interface LedgerPosting {
  accountId: string;
  side: LedgerSide;
  amountMinor: number;
  currency: string;
  memo?: string;
}

export interface BalancedLedgerEntry {
  idempotencyKey: string;
  currency: string;
  postings: LedgerPosting[];
  debitTotalMinor: number;
  creditTotalMinor: number;
}

/**
 * Validates and canonicalizes a balanced, single-currency journal entry.
 * Amounts are integer minor units; floating-point currency values are never accepted.
 * This pure policy is intentionally storage-agnostic. Persistence, authorization,
 * idempotency reservation and outbox publication belong in the transactional service.
 */
export function createBalancedLedgerEntry(input: {
  idempotencyKey: string;
  postings: LedgerPostingInput[];
}): BalancedLedgerEntry {
  if (!input || typeof input !== "object" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/.test(input.idempotencyKey)) {
    throw new Error("A valid ledger idempotency key is required.");
  }
  if (!Array.isArray(input.postings) || input.postings.length < 2 || input.postings.length > 100) {
    throw new Error("A ledger entry must contain between 2 and 100 postings.");
  }

  const accountIds = new Set<string>();
  let currency: string | undefined;
  let debitTotalMinor = 0;
  let creditTotalMinor = 0;

  const postings = input.postings.map((posting): LedgerPosting => {
    if (!posting || typeof posting !== "object" ||
      typeof posting.accountId !== "string" ||
      !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(posting.accountId) ||
      accountIds.has(posting.accountId)) {
      throw new Error("Each posting must reference a unique valid account.");
    }
    accountIds.add(posting.accountId);

    if (posting.side !== "debit" && posting.side !== "credit") {
      throw new Error("Each posting must have a debit or credit side.");
    }
    if (!Number.isSafeInteger(posting.amountMinor) || posting.amountMinor <= 0) {
      throw new Error("Posting amounts must be positive safe integers in minor units.");
    }
    if (typeof posting.currency !== "string" || !/^[A-Z]{3}$/.test(posting.currency)) {
      throw new Error("A valid ISO-style three-letter currency code is required.");
    }
    if (currency && currency !== posting.currency) {
      throw new Error("A journal entry cannot mix currencies.");
    }
    currency = posting.currency;

    if (posting.memo !== undefined && (typeof posting.memo !== "string" || posting.memo.trim().length > 500)) {
      throw new Error("Posting memo must be a string of at most 500 characters.");
    }

    if (posting.side === "debit") debitTotalMinor += posting.amountMinor;
    else creditTotalMinor += posting.amountMinor;

    if (!Number.isSafeInteger(debitTotalMinor) || !Number.isSafeInteger(creditTotalMinor)) {
      throw new Error("Ledger totals exceed the safe integer range.");
    }

    return {
      accountId: posting.accountId,
      side: posting.side,
      amountMinor: posting.amountMinor,
      currency: posting.currency,
      ...(posting.memo?.trim() ? { memo: posting.memo.trim() } : {})
    };
  });

  if (debitTotalMinor !== creditTotalMinor) {
    throw new Error("Ledger entry is not balanced: debits must equal credits.");
  }

  return {
    idempotencyKey: input.idempotencyKey,
    currency: currency!,
    postings,
    debitTotalMinor,
    creditTotalMinor
  };
}
