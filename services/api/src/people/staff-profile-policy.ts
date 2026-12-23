const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const AFFILIATION_TYPES = new Set(["faculty", "school", "department", "research_unit", "administrative_unit"]);

function plain(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function strictRecord(value: unknown, allowed: readonly string[], field: string): Record<string, unknown> {
  if (!plain(value)) throw new TypeError(field + " must be a plain object.");
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowed.includes(key)) throw new TypeError(field + " contains unsupported fields.");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) {
      throw new TypeError(field + " cannot contain accessor or non-enumerable properties.");
    }
  }
  return value;
}
function strictArray(value: unknown, field: string, maximum: number): unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) throw new TypeError(field + " must be a plain array.");
  if (value.length > maximum) throw new TypeError(field + " exceeds the maximum of " + maximum + " entries.");
  const values: unknown[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) throw new TypeError(field + " must be dense and cannot contain accessor entries.");
    values.push(descriptor.value);
  }
  for (const key of Reflect.ownKeys(value)) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length) throw new TypeError(field + " contains unsupported array properties.");
  }
  return values;
}
function identifier(value: unknown): value is string { return typeof value === "string" && IDENTIFIER.test(value); }
function calendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const parsed = Date.parse(value + "T00:00:00.000Z");
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}
function text(value: unknown, maximum: number): value is string {
  return typeof value === "string" && value.trim() === value && value.length > 0 && value.length <= maximum && !/[\u0000-\u001f\u007f]/.test(value);
}

export interface StaffAffiliationProposal {
  organizationReference: string;
  type: "faculty" | "school" | "department" | "research_unit" | "administrative_unit";
  effectiveFrom: string;
  effectiveTo?: string;
}
export interface StaffProfileProposal {
  profileReference: string; personReference: string; staffNumber: string;
  givenName: string; familyName: string; displayName?: string;
  affiliations: StaffAffiliationProposal[]; effectiveFrom: string; effectiveTo?: string; status?: "draft";
}

/** Pure proposal validator; it does not authenticate, resolve references, authorize or persist. */
export function normalizeStaffProfileProposal(input: unknown) {
  const profile = strictRecord(input, ["profileReference","personReference","staffNumber","givenName","familyName","displayName","affiliations","effectiveFrom","effectiveTo","status"], "Staff profile proposal");
  const profileReference = profile.profileReference, personReference = profile.personReference, staffNumber = profile.staffNumber;
  const givenName = profile.givenName, familyName = profile.familyName, displayName = profile.displayName;
  const effectiveFrom = profile.effectiveFrom, effectiveTo = profile.effectiveTo, status = profile.status;
  if (!identifier(profileReference)) throw new TypeError("profileReference must be a valid identifier.");
  if (!identifier(personReference)) throw new TypeError("personReference must be a valid identifier.");
  if (!identifier(staffNumber)) throw new TypeError("staffNumber must be a valid identifier.");
  if (!text(givenName, 120)) throw new TypeError("givenName must be a bounded, trimmed string.");
  if (!text(familyName, 120)) throw new TypeError("familyName must be a bounded, trimmed string.");
  if (displayName !== undefined && !text(displayName, 160)) throw new TypeError("displayName must be a bounded, trimmed string.");
  if (!calendarDate(effectiveFrom) || (effectiveTo !== undefined && (!calendarDate(effectiveTo) || effectiveTo < effectiveFrom))) throw new TypeError("Staff profile effective dates must be valid and ordered.");
  const affiliations = strictArray(profile.affiliations, "Affiliations", 20);
  if (affiliations.length < 1 || affiliations.length > 20) throw new TypeError("At least one and at most twenty affiliations are required.");
  const normalizedAffiliations = affiliations.map((value, index) => {
    const entry = strictRecord(value, ["organizationReference","type","effectiveFrom","effectiveTo"], "Affiliation " + index);
    const organizationReference = entry.organizationReference, type = entry.type, from = entry.effectiveFrom, to = entry.effectiveTo;
    if (!identifier(organizationReference)) throw new TypeError("Affiliation organization reference is invalid.");
    if (typeof type !== "string" || !AFFILIATION_TYPES.has(type)) throw new TypeError("Affiliation type is invalid.");
    if (!calendarDate(from) || (to !== undefined && (!calendarDate(to) || to < from))) throw new TypeError("Affiliation effective dates must be valid and ordered.");
    return Object.freeze({ organizationReference, type: type as StaffAffiliationProposal["type"], effectiveFrom: from, ...(to === undefined ? {} : { effectiveTo: to }) });
  });
  if (status !== undefined && status !== "draft") throw new TypeError("New staff profile proposals must begin in draft status.");
  return Object.freeze({
    schemaVersion: 1, profileReference, personReference, staffNumber, givenName, familyName,
    ...(displayName === undefined ? {} : { displayName }), affiliations: Object.freeze(normalizedAffiliations),
    effectiveFrom, ...(effectiveTo === undefined ? {} : { effectiveTo }), status: "draft" as const
  });
}

export function validateStaffProfileApproval(input: unknown) {
  const evidence = strictRecord(input, ["profileReference","requesterReference","approverReference","approvedAt","authorizationReference","auditReference"], "Staff profile approval evidence");
  const profileReference = evidence.profileReference, requesterReference = evidence.requesterReference;
  const approverReference = evidence.approverReference, approvedAt = evidence.approvedAt;
  const authorizationReference = evidence.authorizationReference, auditReference = evidence.auditReference;
  for (const [field, value] of [["profileReference",profileReference],["requesterReference",requesterReference],["approverReference",approverReference],["authorizationReference",authorizationReference],["auditReference",auditReference]] as const) {
    if (!identifier(value)) throw new TypeError(field + " must be a valid identifier.");
  }
  if (requesterReference === approverReference) throw new TypeError("Staff profile requester and approver must be different people.");
  if (!calendarDate(approvedAt)) throw new TypeError("Approval date must be a valid UTC calendar date.");
  return Object.freeze({ schemaVersion: 1, profileReference, requesterReference, approverReference, approvedAt, authorizationReference, auditReference });
}
