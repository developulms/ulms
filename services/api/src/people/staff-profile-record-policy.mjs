const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
function record(value, allowed) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Staff profile command must be a plain object");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError("Staff profile command must be a plain object");
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowed.includes(key)) throw new TypeError("Staff profile command contains unsupported fields");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) throw new TypeError("Staff profile command cannot contain accessor or non-enumerable properties");
  }
  return value;
}
function text(value, field, max, optional = false) {
  if (optional && (value === undefined || value === null || value === "")) return null;
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new TypeError(field + " must be a non-empty string of at most " + max + " characters");
  return value.trim();
}
function email(value) {
  if (value === null) return null;
  if (value.length > 254 || !/^[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~]+(?:\.[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(value)) throw new TypeError("workEmail must be a valid bounded email address");
  return value.toLowerCase();
}
export function normalizeStaffProfileCommand(input, staffId) {
  const source = record(input, ["displayName","preferredName","workEmail","workPhone","jobTitle","requestId","expectedVersion"]);
  if (!IDENTIFIER.test(staffId)) throw new TypeError("A valid staff identifier is required");
  const displayName = text(source.displayName, "displayName", 160);
  const preferredName = text(source.preferredName, "preferredName", 160, true);
  const workEmail = email(text(source.workEmail, "workEmail", 254, true));
  const workPhone = text(source.workPhone, "workPhone", 40, true);
  if (workPhone !== null && !/^[+0-9().\s-]{6,40}$/.test(workPhone)) throw new TypeError("phone field workPhone contains unsupported characters or length");
  const jobTitle = text(source.jobTitle, "jobTitle", 120, true);
  const requestId = text(source.requestId, "requestId", 128);
  if (!IDENTIFIER.test(requestId)) throw new TypeError("requestId contains unsupported characters");
  const expectedVersion = source.expectedVersion;
  if (expectedVersion !== undefined && (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0)) throw new TypeError("expectedVersion must be a nonnegative safe integer");
  return Object.freeze({ staffId, displayName, preferredName, workEmail, workPhone, jobTitle, requestId, expectedVersion });
}
