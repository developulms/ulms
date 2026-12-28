import { BadRequestException } from "@nestjs/common";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const ISO_4217_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const DATE = /^\d{4}-\d{2}-\d{2}$/;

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

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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
  if (!record(input)) throw new BadRequestException("Fee schedule must be an object.");
  const allowed = new Set(["scheduleId", "tenantId", "programId", "cohortId", "termId", "currency", "effectiveFrom", "effectiveTo", "createdBy", "version", "lines"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new BadRequestException("Fee schedule contains unsupported fields.");
  if (typeof input.version !== "number" || !Number.isSafeInteger(input.version) || input.version !== 1) {
    throw new BadRequestException("A new fee schedule must start at version 1.");
  }
  if (typeof input.currency !== "string" || !ISO_4217_CURRENCIES.has(input.currency)) {
    throw new BadRequestException("Currency must be a supported ISO 4217 code; tenant regional-currency authorization is enforced by the service layer.");
  }
  const effectiveFrom = dateOnly(input.effectiveFrom, "effectiveFrom");
  const effectiveTo = input.effectiveTo === undefined || input.effectiveTo === null ? null : dateOnly(input.effectiveTo, "effectiveTo");
  if (effectiveTo !== null && effectiveTo < effectiveFrom) throw new BadRequestException("effectiveTo cannot precede effectiveFrom.");
  if (!Array.isArray(input.lines) || input.lines.length < 1 || input.lines.length > 100) {
    throw new BadRequestException("A fee schedule must contain between 1 and 100 fee lines.");
  }
  const codes = new Set<string>();
  let totalMinor = 0;
  const lines = input.lines.map((value, index): FeeLine => {
    if (!record(value)) throw new BadRequestException("Fee line " + index + " must be an object.");
    const keys = new Set(["code", "description", "amountMinor", "dueOffsetDays", "refundable"]);
    if (Object.keys(value).some(key => !keys.has(key))) throw new BadRequestException("Fee line contains unsupported fields.");
    const code = identifier(value.code, "fee line code");
    if (codes.has(code)) throw new BadRequestException("Fee line codes must be unique within a schedule.");
    codes.add(code);
    if (typeof value.description !== "string" || value.description.trim() !== value.description || value.description.length < 1 || value.description.length > 240) {
      throw new BadRequestException("Fee line description must be non-empty trimmed text of at most 240 characters.");
    }
    if (typeof value.amountMinor !== "number" || !Number.isSafeInteger(value.amountMinor) || value.amountMinor < 0) {
      throw new BadRequestException("Fee line amountMinor must be a non-negative safe integer.");
    }
    if (typeof value.dueOffsetDays !== "number" || !Number.isSafeInteger(value.dueOffsetDays) || value.dueOffsetDays < 0 || value.dueOffsetDays > 3650) {
      throw new BadRequestException("dueOffsetDays must be an integer from 0 to 3650.");
    }
    if (typeof value.refundable !== "boolean") throw new BadRequestException("refundable must be boolean.");
    totalMinor += value.amountMinor;
    if (!Number.isSafeInteger(totalMinor)) throw new BadRequestException("Fee schedule total exceeds the safe integer range.");
    return Object.freeze({ code, description: value.description, amountMinor: value.amountMinor, dueOffsetDays: value.dueOffsetDays, refundable: value.refundable });
  });
  return Object.freeze({
    scheduleId: identifier(input.scheduleId, "scheduleId"),
    tenantId: identifier(input.tenantId, "tenantId"),
    programId: identifier(input.programId, "programId"),
    cohortId: input.cohortId === undefined || input.cohortId === null ? null : identifier(input.cohortId, "cohortId"),
    termId: identifier(input.termId, "termId"),
    currency: input.currency,
    effectiveFrom,
    effectiveTo,
    createdBy: identifier(input.createdBy, "createdBy"),
    version: 1,
    status: "draft",
    lines: Object.freeze(lines),
    totalMinor
  });
}

/** Version-checked lifecycle policy. The service must persist transitions atomically with audit and outbox records. */
export function transitionFeeSchedule(current: FeeSchedule, input: FeeScheduleTransition): FeeSchedule {
  if (!record(current) || !record(input)) throw new BadRequestException("Fee schedule transition context is invalid.");
  identifier(current.scheduleId, "scheduleId");
  identifier(current.tenantId, "tenantId");
  const actorId = identifier(input.actorId, "actorId");
  if (!Number.isSafeInteger(current.version) || current.version < 1 || current.version >= Number.MAX_SAFE_INTEGER) {
    throw new BadRequestException("Fee schedule version cannot be advanced safely.");
  }
  if (!Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 1 || input.expectedVersion !== current.version) {
    throw new BadRequestException("Fee schedule version conflict.");
  }
  const at = timestamp(input.at, "at");
  if (input.action === "publish") {
    if (current.status !== "draft") throw new BadRequestException("Only a draft fee schedule can be published.");
    if (actorId === current.createdBy) throw new BadRequestException("Fee schedule publication requires an independent approver.");
    return Object.freeze({ ...current, version: current.version + 1, status: "published", publishedBy: actorId, publishedAt: at });
  }
  if (input.action === "retire") {
    if (current.status !== "published") throw new BadRequestException("Only a published fee schedule can be retired.");
    return Object.freeze({ ...current, version: current.version + 1, status: "retired", retiredBy: actorId, retiredAt: at });
  }
  throw new BadRequestException("Unsupported fee schedule transition.");
}
