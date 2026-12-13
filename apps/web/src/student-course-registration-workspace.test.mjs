import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isMyEnrollmentList } from "./student-enrollment-contract.mjs";

const enrollment = {
  resourceId: "enrollment-1", displayName: "Ada Applicant — CS101-2027",
  parentResourceType: "course_offering", parentResourceId: "offering-1",
  status: "active", createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z"
};

test("student self-registration uses authenticated endpoints and is embedded in the student portal", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const student = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(app, /view==="studentPortal"\?<><StudentReleasedResultsWorkspace[\s\S]*?<StudentEnrollmentWorkspace/);
  assert.ok(student.includes("<StudentCourseRegistrationWorkspace request={request}/>"));
  assert.ok(workspace.includes('"/academic/enrollments/me"'));
  assert.ok(workspace.includes('"/academic/enrollments/me/available-offerings"'));
  assert.ok(workspace.includes("courseOfferingId: offeringId"));
  assert.ok(!workspace.includes("studentResourceId:"));
});

test("student portal exposes reasoned withdrawal and keeps the archived enrolment history", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('"/academic/enrollments/me/" + encodeURIComponent(withdrawTarget.resourceId) + "/withdraw"'));
  assert.ok(workspace.includes("expectedUpdatedAt: withdrawTarget.updatedAt"));
  assert.ok(workspace.includes("reason: withdrawReason.trim()"));
  assert.ok(workspace.includes("Withdrawal reason (5–500 characters)"));
  assert.ok(workspace.includes("The archived record remains in your history."));
});

test("student enrollment contract rejects over-disclosing, cross-offering and malformed records", () => {
  assert.equal(isMyEnrollmentList({ items: [enrollment], limit: 100 }), true);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, studentResourceId: "student-1" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, tenantId: "tenant-1" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, parentResourceType: "student" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, status: "pending" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [enrollment, enrollment], limit: 100 }), false);
});


test("student registration does not report success until refreshed API state is validated", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes("const load = useCallback(async (): Promise<boolean> =>"));
  assert.ok(workspace.includes("return validOfferings && validEnrollments;"));
  assert.ok(workspace.includes("const refreshed = await load();"));
  assert.ok(workspace.includes("Your registration request was accepted, but the refreshed course/enrolment data could not be verified."));
  assert.ok(workspace.includes("disabled={loading || Boolean(savingOffering)} onClick={() => void register(item._id)}"));
});

test("student withdrawal does not claim refreshed history is verified when the post-mutation reload fails", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const refreshed = await load\(\);\s*if \(mutation !== mutationSequence\.current\) return;\s*setMessage\(refreshed\s*\? "Your enrolment was withdrawn\. The archived record remains in your history\."\s*: "Your withdrawal request was accepted, but the refreshed course\/enrolment data could not be verified\. Refresh before attempting another change\."\);/);
});

test("student registration and withdrawal cannot publish stale results after workspace unmount", async () => {
  const source = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const mutationSequence = useRef\(0\)/);
  assert.match(source, /sequence\.current \+= 1; mutationSequence\.current \+= 1/);
  for (const name of ["async function register", "async function submitWithdrawal"]) {
    const start = source.indexOf(name);
    const end = source.indexOf(name === "async function register" ? "async function submitWithdrawal" : "return <section", start);
    const action = source.slice(start, end);
    assert.match(action, /const mutation = \+\+mutationSequence\.current/);
    assert.match(action, /if \(mutation !== mutationSequence\.current\) return;/);
    assert.match(action, /if \(mutation === mutationSequence\.current\) setSavingOffering\(""\)/);
  }
});


test("student registration guidance matches the authoritative API's implemented eligibility checks", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /effective published programme curriculum/);
  assert.match(workspace, /eligible term/);
  assert.match(workspace, /configured registration window/);
  assert.match(workspace, /offering capacity/);
  assert.match(workspace, /duplicate active-enrolment prevention/);
  assert.match(workspace, /does not yet expose waitlist management, prerequisite-rule evaluation, fee-hold clearance or timetable-collision checks/);
  assert.doesNotMatch(workspace, /Prerequisites, programme capacity, waitlists, registration windows, fee holds and timetable collision checks are not yet integrated/);
});
