import { BadRequestException } from "@nestjs/common";
import { FeeScheduleInput, FeeScheduleLine, FeeScheduleScope, UpdateFeeScheduleInput } from "./finance.types";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ISO_4217_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const FEE_CODE = /^[A-Z][A-Z0-9_-]{1,23}$/;
const FREQUENCIES = ["one-time", "per-term", "annual"] as const;
const FEE_FIELDS = ["code", "label", "amountMinor", "frequency", "mandatory"] as const;

function plainRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
function exactKeys(value: Record<string, unknown>, allowed: readonly string[], label: string): void {
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowed.includes(key)) throw new BadRequestException(`${label} contains an unsupported field.`);
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new BadRequestException(`${label} must contain own enumerable data properties only.`);
    }
  }
}
function canonicalDate(value: unknown, label: string): Date {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException(`${label} must be a canonical YYYY-MM-DD date.`);
  }
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException(`${label} is not a valid calendar date.`);
  }
  return date;
}
function validateScope(value: unknown): FeeScheduleScope {
  if (value === undefined) return {};
  if (!plainRecord(value)) throw new BadRequestException("Fee schedule scope must be an object.");
  exactKeys(value, ["programId", "academicTermId"], "Fee schedule scope");
  if (value.programId !== undefined && (typeof value.programId !== "string" || !IDENTIFIER.test(value.programId))) {
    throw new BadRequestException("Fee schedule program identifier is invalid.");
  }
  if (value.academicTermId !== undefined &&
      (typeof value.academicTermId !== "string" || value.academicTermId.length > 128 ||
       !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}:[A-Z0-9_-]{1,24}$/.test(value.academicTermId))) {
    throw new BadRequestException("Fee schedule academic term reference is invalid.");
  }
  return {
    ...(typeof value.programId === "string" ? { programId: value.programId } : {}),
    ...(typeof value.academicTermId === "string" ? { academicTermId: value.academicTermId } : {})
  };
}
function validateLines(value: unknown): FeeScheduleLine[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      value.length < 1 || value.length > 50 || Reflect.ownKeys(value).length !== value.length + 1) {
    throw new BadRequestException("Fee schedule requires 1–50 fee lines.");
  }
  const seen = new Set<string>();
  return value.map((raw, index) => {
    if (!plainRecord(raw)) throw new BadRequestException(`Fee line ${index + 1} must be an object.`);
    exactKeys(raw, FEE_FIELDS, `Fee line ${index + 1}`);
    if (typeof raw.code !== "string" || !FEE_CODE.test(raw.code) || seen.has(raw.code)) {
      throw new BadRequestException("Fee line codes must be unique uppercase identifiers.");
    }
    if (typeof raw.label !== "string" || raw.label.trim().length < 2 ||
        raw.label !== raw.label.trim() || raw.label.length > 120) {
      throw new BadRequestException("Fee line labels must be trimmed text up to 120 characters.");
    }
    if (!Number.isSafeInteger(raw.amountMinor) || Number(raw.amountMinor) < 0 || Number(raw.amountMinor) > 1_000_000_000_000) {
      throw new BadRequestException("Fee line amountMinor must be a safe non-negative integer.");
    }
    if (typeof raw.frequency !== "string" || !FREQUENCIES.includes(raw.frequency as typeof FREQUENCIES[number])) {
      throw new BadRequestException("Fee line frequency is invalid.");
    }
    if (typeof raw.mandatory !== "boolean") throw new BadRequestException("Fee line mandatory must be boolean.");
    seen.add(raw.code);
    return { code: raw.code, label: raw.label, amountMinor: Number(raw.amountMinor),
      frequency: raw.frequency as FeeScheduleLine["frequency"], mandatory: raw.mandatory };
  });
}
function validateCommon(input: unknown): asserts input is FeeScheduleInput {
  if (!plainRecord(input)) throw new BadRequestException("Fee schedule input must be an object.");
  exactKeys(input, ["name", "description", "currency", "scope", "effectiveFrom", "effectiveTo", "lines",
    "expectedVersion", "changeNote"], "Fee schedule input");
  if (typeof input.name !== "string" || input.name.trim().length < 2 ||
      input.name !== input.name.trim() || input.name.length > 160) {
    throw new BadRequestException("Fee schedule name must be trimmed text up to 160 characters.");
  }
  if (typeof input.description !== "string" || input.description !== input.description.trim() ||
      input.description.length > 2000) {
    throw new BadRequestException("Fee schedule description must be trimmed text up to 2,000 characters.");
  }
  if (typeof input.currency !== "string" || !ISO_4217_CURRENCIES.has(input.currency)) {
    throw new BadRequestException("Currency must be a recognized ISO 4217 currency code.");
  }
  const scope = validateScope(input.scope);
  const from = canonicalDate(input.effectiveFrom, "effectiveFrom");
  const to = canonicalDate(input.effectiveTo, "effectiveTo");
  if (to.getTime() < from.getTime()) throw new BadRequestException("Fee schedule effectiveTo must not precede effectiveFrom.");
  validateLines(input.lines);
  if (input.expectedVersion !== undefined && (!Number.isSafeInteger(input.expectedVersion) || Number(input.expectedVersion) < 1)) {
    throw new BadRequestException("expectedVersion must be a positive integer.");
  }
  if (input.changeNote !== undefined && (typeof input.changeNote !== "string" ||
      input.changeNote.trim().length < 2 || input.changeNote !== input.changeNote.trim() || input.changeNote.length > 300)) {
    throw new BadRequestException("changeNote must be trimmed text up to 300 characters.");
  }
  void scope;
}
export function validateCreateFeeSchedule(input: unknown): asserts input is FeeScheduleInput {
  validateCommon(input);
  if (plainRecord(input) && (input.expectedVersion !== undefined || input.changeNote !== undefined)) {
    throw new BadRequestException("Create fee schedule input contains update-only fields.");
  }
}
export function validateUpdateFeeSchedule(input: unknown): asserts input is UpdateFeeScheduleInput {
  validateCommon(input);
  if (!plainRecord(input) || !Number.isSafeInteger(input.expectedVersion) || Number(input.expectedVersion) < 1 ||
      typeof input.changeNote !== "string") {
    throw new BadRequestException("Fee schedule update requires expectedVersion and changeNote.");
  }
}
export function validateFeeScheduleLifecycle(input: unknown, requireReason = false): asserts input is { expectedVersion: number; reason?: string } {
  if (!plainRecord(input)) throw new BadRequestException("Fee schedule lifecycle input must be an object.");
  exactKeys(input, requireReason ? ["expectedVersion", "reason"] : ["expectedVersion"], "Fee schedule lifecycle input");
  if (!Number.isSafeInteger(input.expectedVersion) || Number(input.expectedVersion) < 1) {
    throw new BadRequestException("expectedVersion must be a positive integer.");
  }
  if (requireReason && (typeof input.reason !== "string" || input.reason.trim().length < 2 ||
      input.reason !== input.reason.trim() || input.reason.length > 300)) {
    throw new BadRequestException("A retirement reason of 2–300 trimmed characters is required.");
  }
}
