const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const AFFILIATION_TYPES = new Set(["faculty", "school", "department", "research_unit", "administrative_unit"]);
const PROFILE_STATUSES = new Set(["draft", "active", "suspended", "ended"]);

function plain(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function identifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER.test(value);
}
function calendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const parsed = Date.parse(value + "T00:00:00.000Z");
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}
function text(value: unknown, maximum: number): value is string {
  return typeof value === "string" && value.trim() === value && value.length > 0 &&
    value.length <= maximum && !/[\u0000-\u001f\u007f]/.test(value);
}

export interface StaffAffiliationProposal {
  organizationReference: string;
  type: "faculty" | "school" | "department" | "research_unit" | "administrative_unit";
  effectiveFrom: string;
  effectiveTo?: string;
}
export interface StaffProfileProposal {
  profileReference: string;
  personReference: string;
  staffNumber: string;
  givenName: string;
  familyName: string;
  displayName?: string;
  affiliations: StaffAffiliationProposal[];
  effectiveFrom: string;
  effectiveTo?: string;
  status?: "draft";
}

/**
 * Validates a minimal staff/faculty profile proposal.
 * It does not authenticate the actor, resolve person/organization references,
 * authorize access, persist records, or transition lifecycle state.
 */
export function normalizeStaffProfileProposal(input: unknown) {
  if (!plain(input)) throw new TypeError("Staff profile proposal must be a plain object.");
  const allowed = new Set([
    "profileReference", "personReference", "staffNumber", "givenName", "familyName",
    "displayName", "affiliations", "effectiveFrom", "effectiveTo", "status"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new TypeError("Staff profile proposal contains unsupported fields.");
  }
  for (const field of ["profileReference", "personReference", "staffNumber"]) {
    if (!identifier(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  for (const field of ["givenName", "familyName"]) {
    if (!text(input[field], 120)) throw new TypeError(field + " must be a bounded, trimmed string.");
  }
  if (input.displayName !== undefined && !text(input.displayName, 160)) {
    throw new TypeError("displayName must be a bounded, trimmed string.");
  }
  if (!calendarDate(input.effectiveFrom) ||
      (input.effectiveTo !== undefined && (!calendarDate(input.effectiveTo) || input.effectiveTo < input.effectiveFrom))) {
    throw new TypeError("Staff profile effective dates must be valid and ordered.");
  }
  if (!Array.isArray(input.affiliations) || input.affiliations.length < 1 || input.affiliations.length > 20) {
    throw new TypeError("At least one and at most twenty affiliations are required.");
  }
  const affiliations = input.affiliations.map((entry, index) => {
    if (!plain(entry)) throw new TypeError("Affiliation " + index + " must be a plain object.");
    const keys = new Set(["organizationReference", "type", "effectiveFrom", "effectiveTo"]);
    if (Object.keys(entry).some(key => !keys.has(key))) throw new TypeError("Affiliation contains unsupported fields.");
    if (!identifier(entry.organizationReference)) throw new TypeError("Affiliation organization reference is invalid.");
    if (typeof entry.type !== "string" || !AFFILIATION_TYPES.has(entry.type)) throw new TypeError("Affiliation type is invalid.");
    if (!calendarDate(entry.effectiveFrom) ||
        (entry.effectiveTo !== undefined && (!calendarDate(entry.effectiveTo) || entry.effectiveTo < entry.effectiveFrom))) {
      throw new TypeError("Affiliation effective dates must be valid and ordered.");
    }
    return Object.freeze({
      organizationReference: entry.organizationReference,
      type: entry.type,
      effectiveFrom: entry.effectiveFrom,
      ...(entry.effectiveTo === undefined ? {} : { effectiveTo: entry.effectiveTo })
    });
  });
  const status = input.status ?? "draft";
  if (!PROFILE_STATUSES.has(status) || status !== "draft") {
    throw new TypeError("New staff profile proposals must begin in draft status.");
  }
  return Object.freeze({
    schemaVersion: 1,
    profileReference: input.profileReference,
    personReference: input.personReference,
    staffNumber: input.staffNumber,
    givenName: input.givenName,
    familyName: input.familyName,
    ...(input.displayName === undefined ? {} : { displayName: input.displayName }),
    affiliations: Object.freeze(affiliations),
    effectiveFrom: input.effectiveFrom,
    ...(input.effectiveTo === undefined ? {} : { effectiveTo: input.effectiveTo }),
    status: "draft" as const
  });
}

export function validateStaffProfileApproval(input: unknown) {
  if (!plain(input)) throw new TypeError("Staff profile approval evidence must be a plain object.");
  const allowed = new Set(["profileReference", "requesterReference", "approverReference", "approvedAt", "authorizationReference", "auditReference"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Approval evidence contains unsupported fields.");
  for (const field of ["profileReference", "requesterReference", "approverReference", "authorizationReference", "auditReference"]) {
    if (!identifier(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (input.requesterReference === input.approverReference) {
    throw new TypeError("Staff profile requester and approver must be different people.");
  }
  if (!calendarDate(input.approvedAt)) throw new TypeError("Approval date must be a valid UTC calendar date.");
  return Object.freeze({ schemaVersion: 1, ...input });
}
