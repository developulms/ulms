import { BadRequestException } from "@nestjs/common";
import { types as utilTypes } from "node:util";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const ISO_4217_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LINE_FIELDS = ["code", "description", "amountMinor", "dueOffsetDays", "refundable"] as const;
const SCHEDULE_FIELDS = ["scheduleId", "tenantId", "programId", "cohortId", "termId", "currency", "effectiveFrom", "effectiveTo", "createdBy", "version", "lines"] as const;
const CURRENT_FIELDS = [...SCHEDULE_FIELDS, "status", "totalMinor", "publishedBy", "publishedAt", "retiredBy", "retiredAt"] as const;
const TRANSITION_FIELDS = ["action", "actorId", "expectedVersion", "at"] as const;

export type FeeScheduleStatus = "draft" | "published" | "retired";
export interface FeeLine {
  readonly code: string;
  readonly description: string;
  readonly amountMinor: number;
  readonly dueOffsetDays: number;
  readonly refundable: boolean;
}
export interface FeeSchedule {
  readonly scheduleId: string;
  readonly tenantId: string;
  readonly programId: string;
  readonly cohortId: string | null;
  readonly termId: string;
  readonly currency: string;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
  readonly createdBy: string;
  readonly version: number;
  readonly status: FeeScheduleStatus;
  readonly lines: readonly FeeLine[];
  readonly totalMinor: number;
  readonly publishedBy?: string;
  readonly publishedAt?: string;
  readonly retiredBy?: string;
  readonly retiredAt?: string;
}
export interface FeeScheduleTransition {
  readonly action: "publish" | "retire";
  readonly actorId: string;
  readonly expectedVersion: number;
  readonly at: string;
}

/** Reject proxies before reflection; snapshot only allowlisted enumerable own data fields. */
function snapshotRecord(value: unknown, allowedFields: readonly string[], requiredFields: readonly string[], label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value) || utilTypes.isProxy(value)) {
    throw new BadRequestException(label + " must be a plain data object.");
  }
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new BadRequestException(label + " must be a plain data object.");
    const keys = Reflect.ownKeys(value);
    const allowed = new Set(allowedFields);
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string" || !allowed.has(key)) throw new BadRequestException(label + " contains unsupported fields.");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new BadRequestException(label + " must contain only enumerable own data properties.");
      }
      snapshot[key] = descriptor.value;
    }
    for (const key of requiredFields) {
      if (!Object.prototype.hasOwnProperty.call(snapshot, key)) throw new BadRequestException(label + "." + key + " is required.");
    }
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException(label + " could not be safely inspected.");
  }
}
function snapshotLines(value: unknown): unknown[] {
  if (!Array.isArray(value) || utilTypes.isProxy(value)) throw new BadRequestException("Fee lines must be a plain bounded array.");
  try {
    if (Object.getPrototypeOf(value) !== Array.prototype || value.length < 1 || value.length > 100) {
      throw new BadRequestException("A fee schedule must contain between 1 and 100 fee lines.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) throw new BadRequestException("Fee lines must be dense and have no extra properties.");
    const lines: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new BadRequestException("Fee lines must contain only enumerable own data elements.");
      }
      lines.push(descriptor.value);
    }
    return lines;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("Fee lines could not be safely inspected.");
  }
}
function identifier(value: unknown, field: string): string {
  if (typeof value !== "string" || !IDENTIFIER.test(value) || value.trim() !== value) {
    throw new BadRequestException(field + " must be a valid identifier.");
  }
  return value;
}
function dateOnly(value: unknown, field: string): string {
  if (typeof value !== "string" || !DATE.test(value)) throw new BadRequestException(field + " must be YYYY-MM-DD.");
  const parsed = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException(field + " must be a real calendar date.");
  }
  return value;
}
function timestamp(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length > 40) throw new BadRequestException(field + " must be a canonical ISO timestamp.");
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) {
    throw new BadRequestException(field + " must be a canonical ISO timestamp.");
  }
  return value;
}

/** Pure fee schedule validation. Tenant ownership, reference resolution and persistence belong to the authorized service layer. */
export function normalizeFeeSchedule(input: unknown): FeeSchedule {
  const source = snapshotRecord(input, SCHEDULE_FIELDS,
    ["scheduleId", "tenantId", "programId", "termId", "currency", "effectiveFrom", "createdBy", "version", "lines"],
    "Fee schedule");
  if (source.version !== 1) throw new BadRequestException("A new fee schedule must start at version 1.");
  if (typeof source.currency !== "string" || !ISO_4217_CURRENCIES.has(source.currency)) {
    throw new BadRequestException("Currency must be a supported ISO 4217 code; tenant regional-currency authorization is enforced by the service layer.");
  }
  const effectiveFrom = dateOnly(source.effectiveFrom, "effectiveFrom");
  const effectiveTo = source.effectiveTo === undefined || source.effectiveTo === null ? null : dateOnly(source.effectiveTo, "effectiveTo");
  if (effectiveTo !== null && effectiveTo < effectiveFrom) throw new BadRequestException("effectiveTo cannot precede effectiveFrom.");
  const codes = new Set<string>();
  let totalMinor = 0;
  const lines = snapshotLines(source.lines).map((value, index): FeeLine => {
    const line = snapshotRecord(value, LINE_FIELDS, LINE_FIELDS, "Fee line " + index);
    const code = identifier(line.code, "fee line code");
    if (codes.has(code)) throw new BadRequestException("Fee line codes must be unique within a schedule.");
    codes.add(code);
    if (typeof line.description !== "string" || line.description.trim() !== line.description || line.description.length < 1 || line.description.length > 240) {
      throw new BadRequestException("Fee line description must be non-empty trimmed text of at most 240 characters.");
    }
    if (typeof line.amountMinor !== "number" || !Number.isSafeInteger(line.amountMinor) || line.amountMinor < 0) {
      throw new BadRequestException("Fee line amountMinor must be a non-negative safe integer.");
    }
    if (typeof line.dueOffsetDays !== "number" || !Number.isSafeInteger(line.dueOffsetDays) || line.dueOffsetDays < 0 || line.dueOffsetDays > 3650) {
      throw new BadRequestException("dueOffsetDays must be an integer from 0 to 3650.");
    }
    if (typeof line.refundable !== "boolean") throw new BadRequestException("refundable must be boolean.");
    totalMinor += line.amountMinor;
    if (!Number.isSafeInteger(totalMinor)) throw new BadRequestException("Fee schedule total exceeds the safe integer range.");
    return Object.freeze({ code, description: line.description, amountMinor: line.amountMinor, dueOffsetDays: line.dueOffsetDays, refundable: line.refundable });
  });
  return Object.freeze({
    scheduleId: identifier(source.scheduleId, "scheduleId"),
    tenantId: identifier(source.tenantId, "tenantId"),
    programId: identifier(source.programId, "programId"),
    cohortId: source.cohortId === undefined || source.cohortId === null ? null : identifier(source.cohortId, "cohortId"),
    termId: identifier(source.termId, "termId"),
    currency: source.currency,
    effectiveFrom,
    effectiveTo,
    createdBy: identifier(source.createdBy, "createdBy"),
    version: 1,
    status: "draft",
    lines: Object.freeze(lines),
    totalMinor
  });
}

/** Version-checked lifecycle policy. The service must persist transitions atomically with audit and outbox records. */
export function transitionFeeSchedule(current: FeeSchedule, input: FeeScheduleTransition): FeeSchedule {
  const source = snapshotRecord(current, CURRENT_FIELDS,
    ["scheduleId", "tenantId", "programId", "termId", "currency", "effectiveFrom", "createdBy", "version", "status", "lines", "totalMinor"],
    "Current fee schedule");
  const transition = snapshotRecord(input, TRANSITION_FIELDS, TRANSITION_FIELDS, "Fee schedule transition");
  if (typeof source.version !== "number" || !Number.isSafeInteger(source.version) || source.version < 1 || source.version >= Number.MAX_SAFE_INTEGER) {
    throw new BadRequestException("Fee schedule version cannot be advanced safely.");
  }
  if (typeof transition.expectedVersion !== "number" || !Number.isSafeInteger(transition.expectedVersion) ||
      transition.expectedVersion < 1 || transition.expectedVersion !== source.version) {
    throw new BadRequestException("Fee schedule version conflict.");
  }
  const normalized = normalizeFeeSchedule({
    scheduleId: source.scheduleId, tenantId: source.tenantId, programId: source.programId,
    cohortId: source.cohortId, termId: source.termId, currency: source.currency,
    effectiveFrom: source.effectiveFrom, effectiveTo: source.effectiveTo,
    createdBy: source.createdBy, version: 1, lines: source.lines
  });
  if (source.totalMinor !== normalized.totalMinor) throw new BadRequestException("Current fee schedule total does not match its fee lines.");
  const actorId = identifier(transition.actorId, "actorId");
  const at = timestamp(transition.at, "at");
  if (transition.action === "publish") {
    if (source.status !== "draft" || source.publishedBy !== undefined || source.publishedAt !== undefined ||
        source.retiredBy !== undefined || source.retiredAt !== undefined) {
      throw new BadRequestException("Only a valid draft fee schedule can be published.");
    }
    if (actorId === normalized.createdBy) throw new BadRequestException("Fee schedule publication requires an independent approver.");
    return Object.freeze({ ...normalized, version: source.version + 1, status: "published", publishedBy: actorId, publishedAt: at });
  }
  if (transition.action === "retire") {
    if (source.status !== "published" || source.retiredBy !== undefined || source.retiredAt !== undefined) {
      throw new BadRequestException("Only a valid published fee schedule can be retired.");
    }
    const publishedBy = identifier(source.publishedBy, "publishedBy");
    if (publishedBy === normalized.createdBy) throw new BadRequestException("Fee schedule publication requires an independent approver.");
    const publishedAt = timestamp(source.publishedAt, "publishedAt");
    return Object.freeze({ ...normalized, version: source.version + 1, status: "retired", publishedBy, publishedAt, retiredBy: actorId, retiredAt: at });
  }
  throw new BadRequestException("Unsupported fee schedule transition.");
}
