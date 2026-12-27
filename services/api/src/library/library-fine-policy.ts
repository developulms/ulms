import { types as utilTypes } from "node:util";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ISO_4217_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const CURRENCY = (value: unknown): value is string =>
  typeof value === "string" && ISO_4217_CURRENCIES.has(value);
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
  if (typeof input !== "object" || input === null || Array.isArray(input) || utilTypes.isProxy(input)) {
    throw new TypeError("Library fine input must be a safely readable plain object.");
  }
  const allowed = new Set([
    "loanId", "itemId", "policyId", "dueAt", "assessedAt",
    "gracePeriodDays", "dailyRateMinor", "maximumFineMinor", "currency"
  ]);
  let prototype: object | null;
  let keys: (string | symbol)[];
  let descriptors: PropertyDescriptorMap;
  try {
    prototype = Object.getPrototypeOf(input);
    keys = Reflect.ownKeys(input);
    descriptors = Object.getOwnPropertyDescriptors(input);
  } catch {
    throw new TypeError("Library fine input must be a safely readable plain object.");
  }
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("Library fine input must be a plain object.");
  }

  // Read only own enumerable data properties, then validate the detached
  // snapshot. This rejects hidden/accessor/symbol fields and avoids rereading
  // caller-controlled properties after validation.
  const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of keys) {
    if (typeof key !== "string" || !allowed.has(key)) {
      throw new TypeError("Library fine input contains an unsupported or security-owned field.");
    }
    const descriptor = descriptors[key];
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw new TypeError("Library fine input must contain only enumerable data properties.");
    }
    snapshot[key] = descriptor.value;
  }
  for (const key of allowed) {
    if (!Object.prototype.hasOwnProperty.call(snapshot, key)) {
      throw new TypeError("Library fine input is missing a required field.");
    }
  }
  const record = snapshot as unknown as LibraryFineInput;
  for (const [label, value] of [["Loan ID", record.loanId], ["Item ID", record.itemId], ["Policy ID", record.policyId]] as const) {
    if (typeof value !== "string" || !IDENTIFIER.test(value)) throw new TypeError(`${label} is invalid.`);
  }
  if (!validUtcInstant(record.dueAt) || !validUtcInstant(record.assessedAt)) {
    throw new TypeError("Due and assessment times must be valid UTC ISO-8601 instants.");
  }
  if (Date.parse(record.assessedAt) < Date.parse(record.dueAt)) {
    throw new RangeError("A fine cannot be assessed before the due instant.");
  }
  if (!Number.isSafeInteger(record.gracePeriodDays) || record.gracePeriodDays < 0 || record.gracePeriodDays > 365) {
    throw new RangeError("Grace period must be an integer from 0 to 365 days.");
  }
  if (!Number.isSafeInteger(record.dailyRateMinor) || record.dailyRateMinor <= 0 ||
      !Number.isSafeInteger(record.maximumFineMinor) || record.maximumFineMinor <= 0) {
    throw new RangeError("Daily rate and maximum fine must be positive safe integers in minor units.");
  }
  if (!CURRENCY(record.currency)) {
    throw new TypeError("Currency must be an uppercase three-letter ISO 4217 code.");
  }
  const elapsedDays = Math.ceil((Date.parse(record.assessedAt) - Date.parse(record.dueAt)) / DAY_MS);
  const overdueDays = Math.max(0, elapsedDays - record.gracePeriodDays);
  const uncapped = overdueDays * record.dailyRateMinor;
  if (!Number.isSafeInteger(uncapped)) throw new RangeError("Calculated fine exceeds the safe integer range.");
  const amountMinor = Math.min(uncapped, record.maximumFineMinor);
  return Object.freeze({
    schemaVersion: 1,
    loanId: record.loanId,
    itemId: record.itemId,
    policyId: record.policyId,
    dueAt: new Date(record.dueAt).toISOString(),
    assessedAt: new Date(record.assessedAt).toISOString(),
    overdueDays,
    gracePeriodDays: record.gracePeriodDays,
    dailyRateMinor: record.dailyRateMinor,
    amountMinor,
    currency: record.currency,
    status: "assessed"
  });
}
