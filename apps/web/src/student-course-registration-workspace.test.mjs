import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isStudentOfferingList, isMyEnrollmentList } from "./student-enrollment-contract.mjs";

const enrollment = {
  resourceId: "enrollment-1", displayName: "CS101 · Computing",
  parentResourceType: "course_offering", parentResourceId: "offering-1",
  status: "active", createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z"
};

test("student self-service registration is integrated alongside released results", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("./StudentEnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(app.includes('import StudentReleasedResultsWorkspace from "./StudentReleasedResultsWorkspace"'));
  assert.ok(app.includes('import StudentEnrollmentWorkspace from "./StudentEnrollmentWorkspace"'));
  assert.ok(app.indexOf("<StudentReleasedResultsWorkspace") < app.indexOf("<StudentEnrollmentWorkspace"));
  assert.ok(app.includes('view==="studentPortal"?<><StudentReleasedResultsWorkspace'));
  assert.ok(workspace.includes('"/academic/enrollments/me/available-offerings"'));
  assert.ok(workspace.includes('"/academic/enrollments/me"'));
  assert.ok(workspace.includes("courseOfferingId: selectedOffering"));
  assert.ok(!workspace.includes("studentResourceId:"));
});

test("withdrawal is reasoned and uses optimistic concurrency", async () => {
  const workspace = await readFile(new URL("./StudentEnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('"/academic/enrollments/me/" + encodeURIComponent(withdrawal.resourceId) + "/withdraw"'));
  assert.ok(workspace.includes("expectedUpdatedAt: withdrawal.updatedAt"));
  assert.ok(workspace.includes("reason: reason.trim()"));
  assert.ok(workspace.includes("Withdrawal reason (5–500 characters)") || workspace.includes("Reason (5–500 characters)"));
});

test("student enrollment contract rejects over-disclosing, cross-offering and malformed records", () => {
  assert.equal(isMyEnrollmentList({ items: [enrollment], limit: 100 }), true);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, studentResourceId: "student-1" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, tenantId: "tenant-1" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, parentResourceType: "student" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, status: "pending" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [enrollment, enrollment], limit: 100 }), false);
});

test("registration and withdrawal report refresh failure honestly", async () => {
  const workspace = await readFile(new URL("./StudentEnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes("const load = useCallback(async (): Promise<boolean> =>"));
  assert.match(workspace, /The registration request was accepted, but your enrolment register could not be refreshed/);
  assert.match(workspace, /The withdrawal request was accepted, but your enrolment register could not be refreshed/);
});
