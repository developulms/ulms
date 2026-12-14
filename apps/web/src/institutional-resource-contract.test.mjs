import test from "node:test";
import assert from "node:assert/strict";
import {
  buildInstitutionalResourcePayload,
  isInstitutionalResource,
  isInstitutionalResourceList,
  isInstitutionalResourceMutationResult,
  isInstitutionalResourceArchiveResult
} from "./institutional-resource-contract.mjs";

const valid = {
  _id: "registry-1", tenantId: "tenant-1", resourceType: "student",
  resourceId: "student-42", displayName: "Student 42", status: "active",
  createdAt: "2026-12-12T00:00:00.000Z", updatedAt: "2026-12-12T00:00:00.000Z"
};

test("registry contract accepts safe tenant-scoped metadata without creator or identity fields", () => {
  assert.equal(isInstitutionalResource(valid), true);
  assert.equal(isInstitutionalResourceList({ items: [valid], limit: 50 }), true);
});

test("registry contract rejects creator disclosure and mismatched parent references", () => {
  assert.equal(isInstitutionalResource({ ...valid, createdBy: "operator-1" }), false);
  assert.equal(isInstitutionalResource({ ...valid, parentResourceType: "faculty" }), false);
  assert.equal(isInstitutionalResourceList({ items: [valid, valid], limit: 50 }), false);
});

test("registry payload trims display metadata and omits absent parent values", () => {
  assert.deepEqual(buildInstitutionalResourcePayload({
    resourceType: "staff", resourceId: "staff-1", displayName: "  Lecturer  "
  }), { resourceType: "staff", resourceId: "staff-1", displayName: "Lecturer" });
});

test("registry payload rejects malformed identifiers, incomplete parent and self-parent", () => {
  assert.throws(() => buildInstitutionalResourcePayload({ resourceType: "student", resourceId: " ", displayName: "A" }), /RESOURCE_ID_INVALID/);
  assert.throws(() => buildInstitutionalResourcePayload({ resourceType: "student", resourceId: "s1", displayName: "A", parentResourceType: "faculty" }), /RESOURCE_PARENT_INCOMPLETE/);
  assert.throws(() => buildInstitutionalResourcePayload({ resourceType: "student", resourceId: "s1", displayName: "A", parentResourceType: "student", parentResourceId: "s1" }), /RESOURCE_SELF_PARENT/);
});

test("enrollment payload accepts an explicit student resource link", () => {
  assert.deepEqual(buildInstitutionalResourcePayload({
    resourceType: "enrollment", resourceId: "enroll-1", displayName: "Enrollment One",
    parentResourceType: "course_offering", parentResourceId: "offering-1",
    studentResourceId: "student-1"
  }), {
    resourceType: "enrollment", resourceId: "enroll-1", displayName: "Enrollment One",
    parentResourceType: "course_offering", parentResourceId: "offering-1",
    studentResourceId: "student-1"
  });
});

test("enrollment identity link is rejected for other resource types or malformed student IDs", () => {
  assert.throws(() => buildInstitutionalResourcePayload({
    resourceType: "student", resourceId: "student-1", displayName: "Student",
    studentResourceId: "student-2"
  }), /RESOURCE_STUDENT_LINK_TYPE_INVALID/);
  assert.throws(() => buildInstitutionalResourcePayload({
    resourceType: "enrollment", resourceId: "enroll-1", displayName: "Enrollment",
    studentResourceId: " "
  }), /RESOURCE_STUDENT_LINK_INVALID/);
});

test("generic registry responses never disclose enrollment-to-student identity links", () => {
  assert.equal(isInstitutionalResource({ ...valid, resourceType: "enrollment", resourceId: "enroll-1", studentResourceId: "student-1" }), false);
  assert.equal(isInstitutionalResource({ ...valid, studentResourceId: "student-1" }), false);
});


test("resource registration and archive report verified success only after registry refresh", async () => {
  const { readFile } = await import("node:fs/promises");
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const load = useCallback\(async \(\): Promise<boolean> =>/);
  assert.match(workspace, /Resource registration was accepted, but the registry could not be refreshed/);
  assert.match(workspace, /Archive was accepted, but the registry could not be refreshed/);
  assert.ok(workspace.indexOf("const refreshed = await load()") < workspace.indexOf("Resource registration saved."));
  assert.ok(workspace.lastIndexOf("const refreshed = await load()") < workspace.indexOf("Registry reference archived."));
});


test("resource create response must confirm tenant-scoped resource identity and parent", () => {
  assert.equal(isInstitutionalResourceMutationResult(valid, { resourceType: "student", resourceId: "student-42", displayName: "Student 42", status: "active" }), true);
  assert.equal(isInstitutionalResourceMutationResult(valid, { resourceType: "faculty", resourceId: "student-42", status: "active" }), false);
  assert.equal(isInstitutionalResourceMutationResult({ ...valid, status: "archived" }, { status: "active" }), false);
  assert.equal(isInstitutionalResourceMutationResult({ ...valid, createdBy: "actor" }, { status: "active" }), false);
  assert.equal(isInstitutionalResourceMutationResult(null, { status: "active" }), false);
});

test("resource archive response confirms exact resource identity and canonical timestamp", () => {
  const archived = { resourceType: "student", resourceId: "student-42", status: "archived", updatedAt: "2026-12-14T00:00:00.000Z" };
  assert.equal(isInstitutionalResourceArchiveResult(archived, "student", "student-42"), true);
  assert.equal(isInstitutionalResourceArchiveResult(archived, "faculty", "student-42"), false);
  assert.equal(isInstitutionalResourceArchiveResult(archived, "student", "other"), false);
  assert.equal(isInstitutionalResourceArchiveResult({ ...archived, status: "active" }, "student", "student-42"), false);
  assert.equal(isInstitutionalResourceArchiveResult({ ...archived, extra: true }, "student", "student-42"), false);
  assert.equal(isInstitutionalResourceArchiveResult({ ...archived, updatedAt: "2026-02-30T00:00:00.000Z" }, "student", "student-42"), false);
});
