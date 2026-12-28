import { types as utilTypes } from "node:util";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,191}$/;
const ISO_4217_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const DIRECTIONS = new Set(["inflow", "outflow"]);
const LINE_FIELDS = new Set(["lineId", "providerId", "providerAccountReference", "providerReference", "amountMinor", "currency", "direction"]);
const SOURCE_FIELDS = new Set(["recordId", "providerId", "providerAccountReference", "providerReference", "expectedAmountMinor", "currency", "direction"]);

export type ReconciliationDirection = "inflow" | "outflow";
export type SettlementLine = Readonly<{
  lineId: string; providerId: string; providerAccountReference: string;
  providerReference: string; amountMinor: number; currency: string;
  direction: ReconciliationDirection;
}>;
export type ReconciliationSourceRecord = Readonly<{
  recordId: string; providerId: string; providerAccountReference: string;
  providerReference: string; expectedAmountMinor: number; currency: string;
  direction: ReconciliationDirection;
}>;
export type ReconciliationException =
  | "unmatched" | "ambiguous_source" | "currency_mismatch"
  | "direction_mismatch" | "partial_settlement" | "amount_mismatch";
export type ReconciliationLineResult = Readonly<{
  lineId: string; providerReference: string; amountMinor: number; currency: string;
  status: "matched" | ReconciliationException; sourceRecordId?: string;
  expectedAmountMinor?: number;
}>;
export type ReconciliationCurrencyTotal = Readonly<{
  currency: string; lineCount: number; settlementAmountMinor: number;
  matchedAmountMinor: number; exceptionAmountMinor: number;
}>;
export type ReconciliationPreview = Readonly<{
  schemaVersion: 1; status: "preview"; lineCount: number; matchedCount: number;
  exceptionCount: number; totalsByCurrency: readonly ReconciliationCurrencyTotal[];
  lines: readonly ReconciliationLineResult[];
}>;

function plain(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function assertFields(value: Record<string, unknown>, allowed: Set<string>, label: string): void {
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string")) throw new TypeError(label + " must not contain symbol properties.");
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!allowed.has(key) || !descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new TypeError(label + " contains unsupported or accessor-backed fields.");
    }
  }
}
function assertDenseArray(value: unknown, label: string): asserts value is unknown[] {
  if (!Array.isArray(value) || utilTypes.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype || Reflect.ownKeys(value).length !== value.length + 1) {
    throw new TypeError(label + " must be a dense native array.");
  }
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new TypeError(label + " must contain only indexed data values.");
    }
  }
}
function assertIdentifier(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) throw new TypeError(label + " is invalid.");
}
function assertMoney(value: unknown, label: string): asserts value is number {
  if (!Number.isSafeInteger(value) || (value as number) <= 0) throw new TypeError(label + " must be a positive safe integer in minor units.");
}
function assertCurrency(value: unknown): asserts value is string {
  if (typeof value !== "string" || !ISO_4217_CURRENCIES.has(value)) throw new TypeError("Currency must be a supported ISO 4217 code.");
}
function assertDirection(value: unknown): asserts value is ReconciliationDirection {
  if (typeof value !== "string" || !DIRECTIONS.has(value)) throw new TypeError("Reconciliation direction is invalid.");
}
function parseLine(value: unknown): SettlementLine {
  if (!plain(value)) throw new TypeError("Settlement lines must be plain objects.");
  assertFields(value, LINE_FIELDS, "Settlement line");
  for (const field of ["lineId", "providerId", "providerAccountReference", "providerReference"] as const) assertIdentifier(value[field], field);
  assertMoney(value.amountMinor, "Settlement amount");
  assertCurrency(value.currency);
  assertDirection(value.direction);
  return Object.freeze({
    lineId: value.lineId as string, providerId: value.providerId as string,
    providerAccountReference: value.providerAccountReference as string,
    providerReference: value.providerReference as string, amountMinor: value.amountMinor as number,
    currency: value.currency as string, direction: value.direction as ReconciliationDirection
  });
}
function parseSource(value: unknown): ReconciliationSourceRecord {
  if (!plain(value)) throw new TypeError("Reconciliation source records must be plain objects.");
  assertFields(value, SOURCE_FIELDS, "Source record");
  for (const field of ["recordId", "providerId", "providerAccountReference", "providerReference"] as const) assertIdentifier(value[field], field);
  assertMoney(value.expectedAmountMinor, "Expected source amount");
  assertCurrency(value.currency);
  assertDirection(value.direction);
  return Object.freeze({
    recordId: value.recordId as string, providerId: value.providerId as string,
    providerAccountReference: value.providerAccountReference as string,
    providerReference: value.providerReference as string,
    expectedAmountMinor: value.expectedAmountMinor as number,
    currency: value.currency as string, direction: value.direction as ReconciliationDirection
  });
}
function referenceKey(value: Pick<SettlementLine, "providerId" | "providerAccountReference" | "providerReference">): string {
  return JSON.stringify([value.providerId, value.providerAccountReference, value.providerReference]);
}
function compareCodePoints(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function addSafe(total: number, amount: number): number {
  const result = total + amount;
  if (!Number.isSafeInteger(result)) throw new RangeError("Reconciliation total exceeds the safe integer range.");
  return result;
}

/**
 * Produces a deterministic, read-only preview. It never writes a ledger entry,
 * approves a batch, infers tenant ownership or combines different currencies.
 * Callers must supply records obtained from authorized server-side adapters.
 */
export function createReconciliationPreview(input: unknown): ReconciliationPreview {
  if (!plain(input)) throw new TypeError("Reconciliation preview input must be a plain object.");
  assertFields(input, new Set(["settlementLines", "sourceRecords"]), "Reconciliation preview");
  assertDenseArray(input.settlementLines, "Settlement lines");
  assertDenseArray(input.sourceRecords, "Source records");
  if (input.settlementLines.length > 10_000 || input.sourceRecords.length > 10_000) {
    throw new TypeError("A reconciliation preview is limited to 10,000 lines and source records.");
  }
  const lines = input.settlementLines.map(parseLine);
  const sources = input.sourceRecords.map(parseSource);
  const lineIds = new Set<string>();
  for (const line of lines) {
    if (lineIds.has(line.lineId)) throw new TypeError("Settlement line identifiers must be unique within a preview.");
    lineIds.add(line.lineId);
  }
  const sourceIds = new Set<string>();
  const sourceIndex = new Map<string, ReconciliationSourceRecord[]>();
  for (const source of sources) {
    if (sourceIds.has(source.recordId)) throw new TypeError("Source record identifiers must be unique within a preview.");
    sourceIds.add(source.recordId);
    const key = referenceKey(source);
    const candidates = sourceIndex.get(key) ?? [];
    candidates.push(source);
    sourceIndex.set(key, candidates);
  }
  const settlementGroups = new Map<string, SettlementLine[]>();
  for (const line of lines) {
    const key = referenceKey(line);
    const group = settlementGroups.get(key) ?? [];
    group.push(line);
    settlementGroups.set(key, group);
  }

  const results: ReconciliationLineResult[] = [];
  const totals = new Map<string, { lineCount: number; settlementAmountMinor: number; matchedAmountMinor: number; exceptionAmountMinor: number }>();
  let matchedCount = 0;
  for (const [key, group] of settlementGroups) {
    const candidates = sourceIndex.get(key) ?? [];
    const sourceRecord = candidates.length === 1 ? candidates[0] : undefined;
    const matchingCurrencyLines = sourceRecord ? group.filter(line => line.currency === sourceRecord.currency) : [];
    const matchingDirectionLines = sourceRecord ? matchingCurrencyLines.filter(line => line.direction === sourceRecord.direction) : [];
    let groupedAmount = 0;
    for (const line of matchingDirectionLines) groupedAmount = addSafe(groupedAmount, line.amountMinor);
    const groupStatus: ReconciliationLineResult["status"] =
      candidates.length === 0 ? "unmatched" :
      candidates.length > 1 ? "ambiguous_source" :
      groupedAmount < sourceRecord!.expectedAmountMinor ? "partial_settlement" :
      groupedAmount > sourceRecord!.expectedAmountMinor ? "amount_mismatch" : "matched";

    for (const line of group) {
      let status: ReconciliationLineResult["status"];
      if (!sourceRecord) status = candidates.length === 0 ? "unmatched" : "ambiguous_source";
      else if (line.currency !== sourceRecord.currency) status = "currency_mismatch";
      else if (line.direction !== sourceRecord.direction) status = "direction_mismatch";
      else status = groupStatus;
      const result: ReconciliationLineResult = {
        lineId: line.lineId, providerReference: line.providerReference,
        amountMinor: line.amountMinor, currency: line.currency, status,
        ...(sourceRecord ? { sourceRecordId: sourceRecord.recordId, expectedAmountMinor: sourceRecord.expectedAmountMinor } : {})
      };
      results.push(Object.freeze(result));
      const total = totals.get(line.currency) ?? { lineCount: 0, settlementAmountMinor: 0, matchedAmountMinor: 0, exceptionAmountMinor: 0 };
      total.lineCount += 1;
      total.settlementAmountMinor = addSafe(total.settlementAmountMinor, line.amountMinor);
      if (status === "matched") { matchedCount += 1; total.matchedAmountMinor = addSafe(total.matchedAmountMinor, line.amountMinor); }
      else total.exceptionAmountMinor = addSafe(total.exceptionAmountMinor, line.amountMinor);
      totals.set(line.currency, total);
    }
  }
  results.sort((a, b) => compareCodePoints(a.lineId, b.lineId));
  const totalsByCurrency = [...totals.entries()].sort(([a], [b]) => compareCodePoints(a, b)).map(([currency, total]) =>
    Object.freeze({ currency, ...total })
  );
  return Object.freeze({
    schemaVersion: 1, status: "preview", lineCount: results.length,
    matchedCount, exceptionCount: results.length - matchedCount,
    totalsByCurrency: Object.freeze(totalsByCurrency),
    lines: Object.freeze(results)
  });
}
