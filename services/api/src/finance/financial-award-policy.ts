const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const CURRENCY = /^[A-Z]{3}$/;
const UTC_DATE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = new Set(["scholarship", "sponsorship", "waiver"]);
const STATUSES = new Set(["draft", "submitted", "approved", "suspended", "revoked", "expired"]);
function plain(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function id(value: unknown): value is string { return typeof value === "string" && IDENTIFIER.test(value); }
function date(value: unknown): value is string {
  if (typeof value !== "string" || !UTC_DATE.test(value)) return false;
  const ms = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}
function boundedText(value: unknown, max: number = 500): value is string {
  return typeof value === "string" && value.trim().length > 0 &&
    value.trim().length <= max && !/[\u0000-\u001f\u007f]/.test(value);
}

/** Validates a proposed award; it does not authorize or post the award. */
export function createFinancialAwardProposal(input: unknown) {
  if (!plain(input)) throw new TypeError("Award proposal must be a plain object.");
  const allowed = new Set([
    "awardId", "learnerId", "kind", "programReference", "fundingSourceReference",
    "eligibilityRuleReference", "currency", "valueType", "value",
    "maximumValueMinor", "effectiveFrom", "effectiveTo", "status",
    "nonStackingGroup", "reason"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new TypeError("Award proposal contains unsupported fields.");
  }
  for (const field of ["awardId", "learnerId", "programReference", "fundingSourceReference", "eligibilityRuleReference"]) {
    if (!id(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (!KINDS.has(input.kind)) throw new TypeError("Award kind is invalid.");
  if (!CURRENCY.test(input.currency ?? "")) throw new TypeError("Currency must be an uppercase ISO 4217 code.");
  if (!["fixed_minor", "percentage"].includes(input.valueType)) throw new TypeError("Award value type is invalid.");
  if (!Number.isFinite(input.value) || input.value <= 0) throw new TypeError("Award value must be positive and finite.");
  if (input.valueType === "fixed_minor" && (!Number.isSafeInteger(input.value) || input.value <= 0)) {
    throw new TypeError("Fixed award value must be a positive safe integer in minor units.");
  }
  if (input.valueType === "percentage" && input.value > 100) {
    throw new TypeError("Award percentage cannot exceed 100.");
  }
  if (input.maximumValueMinor !== undefined &&
      (!Number.isSafeInteger(input.maximumValueMinor) || input.maximumValueMinor <= 0)) {
    throw new TypeError("Maximum award value must be a positive safe integer in minor units.");
  }
  if (input.valueType === "fixed_minor" && input.maximumValueMinor !== undefined &&
      input.value > input.maximumValueMinor) {
    throw new TypeError("Fixed award value cannot exceed its maximum.");
  }
  if (!date(input.effectiveFrom) || !date(input.effectiveTo) || input.effectiveTo < input.effectiveFrom) {
    throw new TypeError("Award effective dates must be valid and ordered.");
  }
  const status = input.status ?? "draft";
  if (!STATUSES.has(status) || status !== "draft") {
    throw new TypeError("New award proposals must begin in draft status.");
  }
  if (input.nonStackingGroup !== undefined && !id(input.nonStackingGroup)) {
    throw new TypeError("Non-stacking group must be a valid identifier.");
  }
  if (!boundedText(input.reason)) throw new TypeError("A bounded award rationale is required.");
  const result: Record<string, any> = {
    schemaVersion: 1,
    awardId: input.awardId,
    learnerId: input.learnerId,
    kind: input.kind,
    programReference: input.programReference,
    fundingSourceReference: input.fundingSourceReference,
    eligibilityRuleReference: input.eligibilityRuleReference,
    currency: input.currency,
    valueType: input.valueType,
    value: input.value,
    effectiveFrom: input.effectiveFrom,
    effectiveTo: input.effectiveTo,
    status: "draft",
    reason: input.reason.trim()
  };
  if (input.maximumValueMinor !== undefined) result.maximumValueMinor = input.maximumValueMinor;
  if (input.nonStackingGroup !== undefined) result.nonStackingGroup = input.nonStackingGroup;
  return Object.freeze(result);
}

/** Validates independent approval evidence supplied by a trusted service. */
export function validateFinancialAwardApproval(input: unknown) {
  if (!plain(input)) throw new TypeError("Award approval evidence must be a plain object.");
  const allowed = new Set(["awardId", "requesterId", "approverId", "approvedAt", "authorizationReference", "auditReference"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Approval evidence contains unsupported fields.");
  for (const field of ["awardId", "requesterId", "approverId", "authorizationReference", "auditReference"]) {
    if (!id(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (input.requesterId === input.approverId) throw new TypeError("Award requester and approver must be different people.");
  if (!date(input.approvedAt)) throw new TypeError("Approval date must be a valid UTC calendar date.");
  return Object.freeze({ schemaVersion: 1, ...input });
}
