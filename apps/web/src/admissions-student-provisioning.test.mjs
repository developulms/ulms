import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");

test("accepted admissions exposes an explicit, permission-gated student provisioning action", () => {
  assert.match(workspace, /provisionStudent\(item: AdmissionApplication\)/);
  assert.match(workspace, /\/provision-student/);
  assert.match(workspace, /item\.status === "accepted" \? \(provisionedStudentRecords\[item\._id\] \?/);
  assert.match(workspace, /Student record and identity link provisioned/);
  assert.match(workspace, /alreadyProvisioned/);
  assert.match(workspace, /Student record \$\{provisioned\.studentResourceId\}/);
  assert.match(workspace, /active student tenant membership/);
});

test("admissions UI keeps identity-provider provisioning and student course registration as separate lifecycle gates", () => {
  assert.match(workspace, /Identity-provider account creation and role grants remain governed by the identity workflow/);
  assert.match(workspace, /course enrolment remains a separate student-controlled step/);
  assert.doesNotMatch(workspace, /Admission accepted\. Student identity, tenant membership, student record and enrolment are not provisioned by this decision/);
});

test("tenant and session transitions invalidate in-flight student provisioning and clear prior-tenant record references", () => {
  const clearWorkspace = workspace.match(/const clearWorkspace = \(\) => \{([\s\S]*?)\n    \};/);
  assert.ok(clearWorkspace, "admissions context reset handler must exist");
  assert.match(clearWorkspace[1], /mutationSequence\.current \+= 1/);
  assert.match(clearWorkspace[1], /setProvisionedStudentRecords\(\{\}\)/);

  const provisionStudent = workspace.match(/async function provisionStudent\(item: AdmissionApplication\) \{([\s\S]*?)\n  \}/);
  assert.ok(provisionStudent, "student provisioning action must exist");
  assert.match(provisionStudent[1], /const mutation = \+\+mutationSequence\.current/);
  assert.match(provisionStudent[1], /if \(mutation !== mutationSequence\.current\) return/);
  assert.match(provisionStudent[1], /if \(mutation === mutationSequence\.current\) setSaving\(false\)/);
});

test("reviewer provisioning refreshes the API projection and renders durable server-reported status", () => {
  assert.match(workspace, /const refreshed = await load\(\)/);
  assert.match(workspace, /item\.studentProvisioned === true/);
  assert.match(workspace, /hand-off status is retained with the application/);
  assert.doesNotMatch(workspace, /confirmed in this session/);
});
