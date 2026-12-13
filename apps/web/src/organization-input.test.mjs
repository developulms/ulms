import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildOrganizationCreatePayload, normalizeOrganizationName } from "./organization-input.mjs";

const campus = { _id: "campus-1", type: "campus", status: "active", parentId: null, code: "MAIN" };
const faculty = { _id: "faculty-1", type: "faculty", status: "active", parentId: "campus-1", code: "SCI" };
const school = { _id: "school-1", type: "school", status: "active", parentId: "campus-1", code: "BUS" };
const active = [campus, faculty, school];

test("normalizes names and creates root campus payloads", () => {
  assert.equal(normalizeOrganizationName("  Main Campus  "), "Main Campus");
  assert.deepEqual(buildOrganizationCreatePayload({ code: " main-2 ", name: " New Campus ", type: "campus" }, active),
    { code: "MAIN-2", name: "New Campus", type: "campus", parentId: null });
});

test("enforces valid parent type for faculties, schools and departments", () => {
  assert.deepEqual(buildOrganizationCreatePayload({ code: "ENG", name: "Engineering", type: "faculty", parentId: "campus-1" }, active),
    { code: "ENG", name: "Engineering", type: "faculty", parentId: "campus-1" });
  assert.deepEqual(buildOrganizationCreatePayload({ code: "CS", name: "Computer Science", type: "department", parentId: "faculty-1" }, active),
    { code: "CS", name: "Computer Science", type: "department", parentId: "faculty-1" });
  assert.deepEqual(buildOrganizationCreatePayload({ code: "MATH", name: "Mathematics", type: "department", parentId: "school-1" }, active).parentId, "school-1");
  assert.throws(() => buildOrganizationCreatePayload({ code: "ENGX", name: "Engineering", type: "faculty", parentId: "faculty-1" }, active), { message: "ORGANIZATION_PARENT_INVALID" });
  assert.throws(() => buildOrganizationCreatePayload({ code: "CSX", name: "Computing", type: "department", parentId: "campus-1" }, active), { message: "ORGANIZATION_PARENT_INVALID" });
  assert.throws(() => buildOrganizationCreatePayload({ code: "XX", name: "Invalid", type: "campus", parentId: "campus-1" }, active), { message: "ORGANIZATION_PARENT_INVALID" });
});

test("rejects archived, missing and malformed parents plus duplicate sibling codes", () => {
  const archived = [{ ...campus, status: "archived" }];
  assert.throws(() => buildOrganizationCreatePayload({ code: "ENG", name: "Engineering", type: "faculty", parentId: "campus-1" }, archived), { message: "ORGANIZATION_PARENT_INVALID" });
  assert.throws(() => buildOrganizationCreatePayload({ code: "ENG", name: "Engineering", type: "faculty", parentId: "missing" }, active), { message: "ORGANIZATION_PARENT_INVALID" });
  assert.throws(() => buildOrganizationCreatePayload({ code: "SCI", name: "Science 2", type: "faculty", parentId: "campus-1" }, active), { message: "ORGANIZATION_CODE_DUPLICATE" });
});

test("rejects invalid names, codes and unsupported organization types", () => {
  for (const name of [" ", "A", "x".repeat(121)]) assert.throws(() => normalizeOrganizationName(name), { message: "ORGANIZATION_NAME_INVALID" });
  for (const code of ["A", "bad code", "x".repeat(33)]) assert.throws(() => buildOrganizationCreatePayload({ code, name: "Valid Name", type: "campus" }, active), { message: "ORGANIZATION_CODE_INVALID" });
  assert.throws(() => buildOrganizationCreatePayload({ code: "VALID", name: "Valid Name", type: "unknown" }, active), { message: "ORGANIZATION_TYPE_INVALID" });
});

test("organization create form validates normalized payload before API mutation", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.ok(app.includes('import { buildOrganizationCreatePayload, normalizeOrganizationName } from "./organization-input.mjs"'));
  assert.match(app, /payload\s*=\s*buildOrganizationCreatePayload\(/);
  assert.match(app, /body:\s*JSON\.stringify\(payload\)/);
  assert.match(app, /ORGANIZATION_PARENT_INVALID/);
  assert.match(app, /ORGANIZATION_CODE_DUPLICATE/);
  assert.match(app, /name=normalizeOrganizationName\(orgEditName\)/);
  assert.match(app, /expectedUpdatedAt:org\.updatedAt/);
});
