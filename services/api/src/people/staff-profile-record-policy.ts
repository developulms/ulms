const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
function record(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== "object") throw new TypeError("Staff profile command must be a plain object");
  try {
    if (Array.isArray(value)) throw new TypeError("Staff profile command must be a plain object");
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError("Staff profile command must be a plain object");
    const keys = Reflect.ownKeys(value);
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string" || !allowed.includes(key)) throw new TypeError("Staff profile command contains unsupported fields");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) {
        throw new TypeError("Staff profile command cannot contain accessor or non-enumerable properties");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof TypeError && (
      error.message === "Staff profile command must be a plain object" ||
      error.message === "Staff profile command contains unsupported fields" ||
      error.message === "Staff profile command cannot contain accessor or non-enumerable properties"
    )) throw error;
    throw new TypeError("Staff profile command must be a safely readable plain object");
  }
}
function text(value: unknown, field: string, max: number): string;
function text(value: unknown, field: string, max: number, optional: true): string | null;
function text(value: unknown, field: string, max: number, optional = false): string | null {
  if (optional && (value === undefined || value === null || value === "")) return null;
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new TypeError(field + " must be a non-empty string of at most " + max + " characters");
  return value.trim();
}
function email(value: string | null): string | null {
  if (value === null) return null;
  if (value.length > 254 || !/^[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~]+(?:\.[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(value)) throw new TypeError("workEmail must be a valid bounded email address");
  return value.toLowerCase();
}
export function normalizeStaffProfileCommand(input: unknown, staffId: string) {
  const source = record(input, ["displayName","preferredName","workEmail","workPhone","jobTitle","requestId","expectedVersion"]);
  if (!IDENTIFIER.test(staffId)) throw new TypeError("A valid staff identifier is required");
  const displayName = text(source.displayName, "displayName", 160);
  const preferredName = text(source.preferredName, "preferredName", 160, true);
  const workEmail = email(text(source.workEmail, "workEmail", 254, true));
  const workPhone = text(source.workPhone, "workPhone", 40, true);
  if (workPhone !== null && !/^[+0-9().\s-]{6,40}$/.test(workPhone)) throw new TypeError("phone field workPhone contains unsupported characters or length");
  const jobTitle = text(source.jobTitle, "jobTitle", 120, true);
  const requestId = text(source.requestId, "requestId", 128);
  if (requestId === null || !IDENTIFIER.test(requestId)) throw new TypeError("requestId contains unsupported characters");
  const expectedVersion = source.expectedVersion;
  if (expectedVersion !== undefined && (!Number.isSafeInteger(expectedVersion) || (expectedVersion as number) < 0)) throw new TypeError("expectedVersion must be a nonnegative safe integer");
  return Object.freeze({ staffId, displayName, preferredName, workEmail, workPhone, jobTitle, requestId, expectedVersion: expectedVersion as number | undefined });
}
