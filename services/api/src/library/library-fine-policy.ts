const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const CURRENCY = /^[A-Z]{3}$/;
const DAY_MS = 86_400_000;

export type LibraryFineInput = Readonly<{
  loanId: string;
  itemId: string;
  policyId: string;
  dueAt: string;
  assessedAt: string;
  gracePeriodDays: number;
  dailyRateMinor: number;
  maximumFineMinor: number;
  currency: string;
}>;

export type LibraryFineAssessment = Readonly<{
  schemaVersion: 1;
  loanId: string;
  itemId: string;
  policyId: string;
  dueAt: string;
  assessedAt: string;
  overdueDays: number;
  gracePeriodDays: number;
  dailyRateMinor: number;
  amountMinor: number;
  currency: string;
  status: "assessed";
}>;

function validUtcInstant(value: unknown): value is string {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return false;
  // Date.parse accepts one- and two-digit fractional seconds, but toISOString
  // always emits three digits. Normalize equivalent instants before comparing.
  const normalized = value
    .replace(/\.(\d{1,2})Z$/, (_match, fraction: string) => `.${fraction.padEnd(3, "0")}Z`)
    .replace(/\.000Z$/, "Z");
  return new Date(time).toISOString().replace(/\.000Z$/, "Z") === normalized;
}

/**
 * Calculates a policy-based fine in integer minor currency units.
 * The caller must load an authoritative loan and policy under trusted
 * tenant context. This function neither authorizes nor posts a ledger charge.
 */
export function assessLibraryFine(input: LibraryFineInput): LibraryFineAssessment {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(input))) {
    throw new TypeError("Library fine input must be a plain object.");
  }
  const allowed = new Set([
    "loanId", "itemId", "policyId", "dueAt", "assessedAt",
    "gracePeriodDays", "dailyRateMinor", "maximumFineMinor", "currency"
  ]);
  const forbidden = new Set(["tenantId", "patronId", "studentId", "accountId", "ledgerEntryId", "status", "waivedBy"]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key) || forbidden.has(key)) throw new TypeError("Library fine input contains an unsupported or security-owned field.");
  }
  for (const [label, value] of [["Loan ID", input.loanId], ["Item ID", input.itemId], ["Policy ID", input.policyId]] as const) {
    if (typeof value !== "string" || !IDENTIFIER.test(value)) throw new TypeError(`${label} is invalid.`);
  }
  if (!validUtcInstant(input.dueAt) || !validUtcInstant(input.assessedAt)) {
    throw new TypeError("Due and assessment times must be valid UTC ISO-8601 instants.");
  }
  if (Date.parse(input.assessedAt) < Date.parse(input.dueAt)) {
    throw new RangeError("A fine cannot be assessed before the due instant.");
  }
  if (!Number.isSafeInteger(input.gracePeriodDays) || input.gracePeriodDays < 0 || input.gracePeriodDays > 365) {
    throw new RangeError("Grace period must be an integer from 0 to 365 days.");
  }
  if (!Number.isSafeInteger(input.dailyRateMinor) || input.dailyRateMinor <= 0 ||
      !Number.isSafeInteger(input.maximumFineMinor) || input.maximumFineMinor <= 0) {
    throw new RangeError("Daily rate and maximum fine must be positive safe integers in minor units.");
  }
  if (typeof input.currency !== "string" || !CURRENCY.test(input.currency)) {
    throw new TypeError("Currency must be an uppercase three-letter ISO 4217 code.");
  }
  const elapsedDays = Math.ceil((Date.parse(input.assessedAt) - Date.parse(input.dueAt)) / DAY_MS);
  const overdueDays = Math.max(0, elapsedDays - input.gracePeriodDays);
  const uncapped = overdueDays * input.dailyRateMinor;
  if (!Number.isSafeInteger(uncapped)) throw new RangeError("Calculated fine exceeds the safe integer range.");
  const amountMinor = Math.min(uncapped, input.maximumFineMinor);
  return Object.freeze({
    schemaVersion: 1,
    loanId: input.loanId,
    itemId: input.itemId,
    policyId: input.policyId,
    dueAt: new Date(input.dueAt).toISOString(),
    assessedAt: new Date(input.assessedAt).toISOString(),
    overdueDays,
    gracePeriodDays: input.gracePeriodDays,
    dailyRateMinor: input.dailyRateMinor,
    amountMinor,
    currency: input.currency,
    status: "assessed"
  });
}
