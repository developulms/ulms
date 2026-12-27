import { BadRequestException } from "@nestjs/common";
const INPUT_FIELDS = new Set(["name", "description", "roles"]);
const ROLE = /^[a-z][a-z0-9._:-]{1,63}$/;
const ALLOWED_ROLES = new Set(["student", "instructor", "faculty", "staff", "administrator", "librarian", "finance", "registrar"]);
function fail(message) { throw new BadRequestException(message); }
function snapshotRecord(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) fail("Audience segment input must be a plain object.");
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) fail("Audience segment input must be a plain object.");
    const snapshot = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !INPUT_FIELDS.has(key)) fail("Audience segment input contains unsupported fields.");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) fail("Audience segment input cannot contain accessor or non-enumerable properties.");
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    fail("Audience segment input must be safely readable.");
  }
}
function snapshotRoles(value) {
  if (!Array.isArray(value)) fail("Select one or more supported audience roles.");
  try {
    if (Object.getPrototypeOf(value) !== Array.prototype) fail("Audience roles must be a plain array.");
    const keys = Reflect.ownKeys(value), length = value.length;
    if (!Number.isSafeInteger(length) || length < 1 || length > 7 || keys.length !== length + 1 || !keys.includes("length")) fail("Select one or more supported, unique audience roles.");
    const roles = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) fail("Audience roles must be a dense array of own data values.");
      const role = descriptor.value;
      if (typeof role !== "string" || !ROLE.test(role) || !ALLOWED_ROLES.has(role)) fail("Select one or more supported, unique audience roles.");
      roles.push(role);
    }
    if (new Set(roles).size !== roles.length) fail("Select one or more supported, unique audience roles.");
    return roles;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    fail("Audience roles must be safely readable.");
  }
}
export function snapshotAudienceSegmentInput(input) {
  const record = snapshotRecord(input), name = record.name, description = record.description, roles = snapshotRoles(record.roles);
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) fail("Audience segment name must contain 2–100 characters.");
  if (description !== undefined && (typeof description !== "string" || description.trim().length > 500)) fail("Audience segment description must not exceed 500 characters.");
  return Object.freeze({ name: name.trim(), description: description === undefined ? "" : description.trim(), roles: Object.freeze(roles.slice().sort()) });
}
