const STATUSES = new Set(["draft", "active", "on_leave", "suspended", "ended"]);
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
function strictRecord(value, allowed, field) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError(field + " must be a plain object");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError(field + " must be a plain object");
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowed.includes(key)) throw new TypeError(field + " contains unsupported fields");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) {
      throw new TypeError(field + " cannot contain accessor or non-enumerable properties");
    }
  }
  return value;
}
function text(value, field, max = 160) {
  if (typeof value !== "string" || value.trim() !== value || !value || value.length > max) throw new TypeError(field + " must be a non-empty trimmed string (max " + max + ")");
  return value;
}
function date(value, field) {
  if (typeof value !== "string" || !DATE_ONLY.test(value)) throw new TypeError(field + " must use YYYY-MM-DD");
  const parsed = new Date(value + "T00:00:00.000Z");
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) throw new RangeError(field + " must be a valid calendar date");
  return value;
}
function optionalDate(value, field) { return value == null ? null : date(value, field); }
/** Validates and freezes the domain-owned, non-secret staff profile attributes. */
export function normalizeStaffProfile(input) {
  strictRecord(input, ["staffId", "displayName", "employeeNumber", "jobTitle", "employmentStatus", "startDate", "endDate", "affiliations"], "profile");
  const status = input.employmentStatus ?? "draft";
  if (!STATUSES.has(status)) throw new TypeError("employmentStatus is unsupported");
  const affiliations = input.affiliations ?? [];
  if (!Array.isArray(affiliations)) throw new TypeError("affiliations must be an array");
  const normalizedAffiliations = affiliations.map((item, index) => {
    strictRecord(item, ["organizationUnitId", "title", "isPrimary", "effectiveFrom", "effectiveTo"], "affiliations[" + index + "]");
    if (item.isPrimary !== undefined && typeof item.isPrimary !== "boolean") throw new TypeError("affiliations[" + index + "].isPrimary must be a boolean");
    const affiliation = {
      organizationUnitId: text(item.organizationUnitId, "affiliation.organizationUnitId"),
      title: text(item.title, "affiliation.title", 120),
      isPrimary: item.isPrimary === true,
      effectiveFrom: date(item.effectiveFrom, "affiliation.effectiveFrom"),
      effectiveTo: optionalDate(item.effectiveTo, "affiliation.effectiveTo"),
    };
    if (affiliation.effectiveTo !== null && affiliation.effectiveTo < affiliation.effectiveFrom) throw new RangeError("affiliation effectiveTo must not precede effectiveFrom");
    return Object.freeze(affiliation);
  });
  const units = normalizedAffiliations.map(x => x.organizationUnitId);
  if (new Set(units).size !== units.length) throw new RangeError("an organization unit may appear only once in affiliations");
  if (normalizedAffiliations.filter(x => x.isPrimary).length > 1) throw new RangeError("at most one affiliation may be primary");
  const profile = {
    staffId: text(input.staffId, "staffId"),
    displayName: text(input.displayName, "displayName"),
    employeeNumber: input.employeeNumber == null ? null : text(input.employeeNumber, "employeeNumber", 80),
    jobTitle: input.jobTitle == null ? null : text(input.jobTitle, "jobTitle", 120),
    employmentStatus: status,
    startDate: optionalDate(input.startDate, "startDate"),
    endDate: optionalDate(input.endDate, "endDate"),
    affiliations: Object.freeze(normalizedAffiliations),
  };
  if (profile.startDate && profile.endDate && profile.endDate < profile.startDate) throw new RangeError("endDate must not precede startDate");
  if (profile.employmentStatus === "ended" && !profile.endDate) throw new RangeError("ended staff profiles require endDate");
  if (profile.employmentStatus !== "ended" && profile.endDate) throw new RangeError("endDate is only valid for ended staff profiles");
  if (profile.employmentStatus === "active" && !profile.startDate) throw new RangeError("active staff profiles require startDate");
  return Object.freeze(profile);
}
function directoryProjectionInput(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("profile must be a plain object");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError("profile must be a plain object");
  if (Reflect.ownKeys(value).some(key => typeof key !== "string")) throw new TypeError("profile contains unsupported symbol fields");
  const allowed = ["staffId", "displayName", "employeeNumber", "jobTitle", "employmentStatus", "startDate", "endDate", "affiliations"];
  const selected = {};
  for (const key of allowed) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor) continue;
    if (!("value" in descriptor) || descriptor.enumerable !== true) throw new TypeError("profile projection cannot read accessor or non-enumerable properties");
    selected[key] = descriptor.value;
  }
  return selected;
}
/** Only explicitly approved fields are returned; contact, payroll and credential data are never projected. */
export function projectStaffDirectoryEntry(profile, { includeEmployeeNumber = false } = {}) {
  const normalized = normalizeStaffProfile(directoryProjectionInput(profile));
  const primary = normalized.affiliations.find(item => item.isPrimary) ?? null;
  const entry = {
    staffId: normalized.staffId,
    displayName: normalized.displayName,
    jobTitle: normalized.jobTitle,
    employmentStatus: normalized.employmentStatus,
    primaryOrganizationUnitId: primary?.organizationUnitId ?? null,
    primaryTitle: primary?.title ?? null,
  };
  if (includeEmployeeNumber) entry.employeeNumber = normalized.employeeNumber;
  return Object.freeze(entry);
}
