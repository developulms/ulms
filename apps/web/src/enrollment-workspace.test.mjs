import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  isActiveStudentList, isActiveCourseOfferingList, isEnrollmentResourceList, isEnrollmentArchiveResult
} from "./enrollment-contract.mjs";

const student = { resourceId: "student-1", resourceType: "student", displayName: "Ada Learner", status: "active", updatedAt: "2026-12-12T10:00:00.000Z" };
const offering = {
  _id: "offering-1", code: "CS101-2027", title: "Computing", courseId: "course-1",
  academicTermId: "calendar-1:SEM1", organizationId: "department-1",
  status: "active", gradebookGuardRevision: 3, updatedAt: "2026-12-12T10:00:00.000Z"
};
const enrollment = {
  resourceId: "enrollment-1", resourceType: "enrollment", displayName: "Ada Learner",
  parentResourceType: "course_offering", parentResourceId: "offering-1",
  status: "active", updatedAt: "2026-12-12T10:00:00.000Z"
};

test("Enrolment navigation opens a dedicated API-backed registration workspace", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(app.includes('import EnrollmentWorkspace from "./EnrollmentWorkspace"'));
  assert.ok(app.includes('view==="enrolment"?'));
  assert.ok(workspace.includes('"/academic/resources?resourceType=student&status=active&limit=100"'));
  assert.ok(workspace.includes('"/academic/course-offerings?status=active&limit=100"'));
  assert.ok(workspace.includes('resourceType: "enrollment"'));
  assert.ok(workspace.includes('"/archive"'));
  assert.ok(workspace.includes("expectedUpdatedAt: withdrawal.updatedAt"));
});

test("student and active offering response contracts reject malformed and over-disclosing data", () => {
  assert.equal(isActiveStudentList({ items: [student], limit: 100 }), true);
  assert.equal(isActiveStudentList({ items: [{ ...student, studentResourceId: "another-student" }], limit: 100 }), false);
  assert.equal(isActiveStudentList({ items: [{ ...student, status: "archived" }], limit: 100 }), false);
  assert.equal(isActiveCourseOfferingList({ items: [offering], limit: 100 }), true);
  assert.equal(isActiveCourseOfferingList({ items: [{ ...offering, status: "closed" }], limit: 100 }), false);
  assert.equal(isActiveCourseOfferingList({ items: [{ ...offering, gradebookGuardRevision: -1 }], limit: 100 }), false);
});

test("enrollment list is bound to the selected offering and never discloses student resource identifiers", () => {
  assert.equal(isEnrollmentResourceList({ items: [enrollment], limit: 100 }, "offering-1"), true);
  assert.equal(isEnrollmentResourceList({ items: [enrollment], limit: 100 }, "other-offering"), false);
  assert.equal(isEnrollmentResourceList({ items: [{ ...enrollment, studentResourceId: "student-1" }], limit: 100 }, "offering-1"), false);
  assert.equal(isEnrollmentResourceList({ items: [{ ...enrollment, parentResourceType: "department" }], limit: 100 }, "offering-1"), false);
});


test("enrollment and withdrawal only report verified register state after refresh succeeds", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const loadEnrollments = useCallback\(async \(id: string\): Promise<boolean> =>/);
  assert.match(workspace, /The enrolment request was accepted, but the active enrolment register could not be refreshed/);
  assert.match(workspace, /The withdrawal request was accepted, but the active enrolment register could not be refreshed/);
  assert.ok(workspace.indexOf("const refreshed = await loadEnrollments(selectedOffering._id)") < workspace.indexOf("Student enrolled."));
});


test("enrollment and withdrawal mutations cannot publish stale feedback after changing offerings", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const mutationSequence = useRef\(0\)/);
  assert.match(workspace, /mutationSequence\.current \+= 1; setSaving\(false\); setWithdrawal\(null\)/);
  assert.match(workspace, /window\.addEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
  for (const name of ["submitEnrollment", "withdrawEnrollment"]) {
    const start = workspace.indexOf("async function " + name);
    const end = workspace.indexOf("\n  }", start);
    const action = workspace.slice(start, end);
    assert.match(action, /const mutation = \+\+mutationSequence\.current/);
    assert.match(action, /if \(mutation !== mutationSequence\.current\) return;/);
    assert.match(action, /if \(mutation === mutationSequence\.current\) setSaving\(false\)/);
  }
  assert.match(workspace, /const targetOfferingId = selectedOffering\._id/);
  assert.match(workspace, /const targetOfferingId = selectedOffering\?\._id \?\? ""/);
});


test("registrar workspace tracks student, offering and register API availability independently", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /Promise\.allSettled\(/);
  assert.match(workspace, /students: studentsValid \? "ready" : "unavailable"/);
  assert.match(workspace, /offerings: offeringsValid \? "ready" : "unavailable"/);
  assert.match(workspace, /enrollments: selectedOfferingId \? \(!studentsValid \|\| !offeringsValid \? "unavailable" : "loading"\) : "idle"/);
  assert.match(workspace, /availability\.students === "ready" \? students\.length : "—"/);
  assert.match(workspace, /selectedRegisterReady \? enrollments\.length : "—"/);
  assert.match(workspace, /const registrationReady = availability\.students === "ready" && availability\.offerings === "ready" && selectedRegisterReady/);
  assert.match(workspace, /disabled=\{saving \|\| !selectedStudent \|\| !registrationReady\}/);
});

test("registrar workspace never presents an unavailable register as an empty offering", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /The active enrolment register is unavailable or could not be verified\. No empty result is assumed\./);
  assert.match(workspace, /selectedRegisterReady && visible\.length === 0/);
  assert.match(workspace, /availability\.offerings === "unavailable" \? "Active course offerings unavailable"/);
  assert.match(workspace, /No unavailable response is treated as an empty result/);
});


test("registrar workspace never shows a previous offering register as the selected offering's verified register", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const \[loadedOfferingId, setLoadedOfferingId\] = useState\(""/);
  assert.match(workspace, /const selectedRegisterReady = availability\.enrollments === "ready" && loadedOfferingId === offeringId/);
  assert.match(workspace, /const selectedRegisterUnavailable = availability\.enrollments === "unavailable" && loadedOfferingId === offeringId/);
  assert.match(workspace, /setLoadedOfferingId\(id\)/);
  assert.match(workspace, /setLoadedOfferingId\(""/);
});


test("registrar prerequisite refresh invalidates previously loaded register data before revalidation", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const selectedOfferingId = offeringIdRef\.current/);
  assert.match(workspace, /if \(selectedOfferingId\) \{ setLoadedOfferingId\(selectedOfferingId\); setEnrollments\(\[\]\); \}/);
  assert.match(workspace, /enrollments: selectedOfferingId \? "loading" : "idle"/);
});


test("registrar workspace hides previous offering rows until the selected register is verified", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /selectedRegisterReady && visible\.map\(item =>/);
  assert.match(workspace, /selectedRegisterReady \? enrollments\.length : "—"/);
});

test("registrar refresh invalidates prior register state and reloads the currently selected offering", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /offeringIdRef\.current = nextOfferingId/);
  assert.match(workspace, /enrollments: selectedOfferingId \? \(!studentsValid \|\| !offeringsValid \? "unavailable" : "loading"\) : "idle"/);
  assert.match(workspace, /if \(valid\) await loadEnrollments\(offeringIdRef\.current\)/);
  assert.match(workspace, /offeringIdRef\.current = event\.target\.value; setOfferingId\(event\.target\.value\)/);
});

test("enrollment creation and withdrawal validate authoritative mutation responses before reporting success", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const enrollmentResourceId = crypto\.randomUUID\(\)/);
  assert.match(workspace, /const created: unknown = await request\("\/academic\/resources"/);
  assert.match(workspace, /isEnrollmentResourceList\(\{ items: \[created\], limit: 1 \}, targetOfferingId\)/);
  assert.match(workspace, /created as Enrollment\)\.resourceId !== enrollmentResourceId/);
  assert.match(workspace, /created as Enrollment\)\.displayName !== selectedStudent\.displayName/);
  assert.match(workspace, /const archived: unknown = await request\("\/academic\/resources\/enrollment\//);
  assert.match(workspace, /isEnrollmentArchiveResult\(archived, targetEnrollmentId\)/);
});

test("enrollment archive response contract rejects wrong identities, states and malformed timestamps", () => {
  const valid = { resourceType: "enrollment", resourceId: "enrollment-1", status: "archived", updatedAt: "2026-12-12T10:00:00.000Z" };
  assert.equal(isEnrollmentArchiveResult(valid, "enrollment-1"), true);
  assert.equal(isEnrollmentArchiveResult(valid, "enrollment-2"), false);
  assert.equal(isEnrollmentArchiveResult({ ...valid, status: "active" }, "enrollment-1"), false);
  assert.equal(isEnrollmentArchiveResult({ ...valid, resourceType: "student" }, "enrollment-1"), false);
  assert.equal(isEnrollmentArchiveResult({ ...valid, updatedAt: "not-a-date" }, "enrollment-1"), false);
  assert.equal(isEnrollmentArchiveResult({ ...valid, studentResourceId: "student-1" }, "enrollment-1"), false);
});


test("clearing the selected offering invalidates any in-flight register response", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  const start = workspace.indexOf("const loadEnrollments = useCallback");
  const end = workspace.indexOf("\n  }, [request]);", start);
  const loader = workspace.slice(start, end);
  assert.match(loader, /const current = \+\+sequence\.current;[\s\S]*?if \(!id\) \{[\s\S]*?setLoadedOfferingId\(""\);[\s\S]*?setEnrollments\(\[\]\);[\s\S]*?setLoading\(false\);[\s\S]*?return true;/);
  assert.match(loader, /if \(current !== sequence\.current\) return false;/);
});


test("active enrolment register table has a descriptive caption and explicit column header semantics", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /<caption className="sr-only">Active enrolment register for the selected course offering, showing student display name, enrolment reference, registration update, status and available action<\/caption>/);
  assert.equal((workspace.match(/<th scope="col">/g) ?? []).length, 5);
});


test("registrar clears tenant-scoped students, offerings and enrollments before reloading on institution change", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /window\.addEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
  const start = workspace.indexOf("const handleTenantChange = () => {");
  const end = workspace.indexOf("const handleSessionExpired = () => {", start);
  const handler = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const expected of ["clearTenantData();", "void loadBase();"]) assert.ok(handler.includes(expected), expected);
  for (const expected of ["setStudents([])", "setOfferings([])", "setEnrollments([])", 'setOfferingId("")', 'setStudentId("")', 'setLoadedOfferingId("")']) assert.ok(workspace.includes(expected), expected);
  assert.match(workspace, /window\.removeEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
});

test("registrar invalidates pending reads and mutations and clears protected records on session expiry", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /window\.addEventListener\("ulms:session-expired", handleSessionExpired\)/);
  const start = workspace.indexOf("const handleSessionExpired = () => {");
  const end = workspace.indexOf('window.addEventListener("ulms:tenant-context-changed"', start);
  const handler = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const expected of ["clearTenantData();", 'setAvailability({ students: "unavailable", offerings: "unavailable", enrollments: "unavailable" })', "Your session has expired. Sign in again to access enrolment records."]) assert.ok(handler.includes(expected), expected);
  assert.match(workspace, /sequence\.current \+= 1/);
  assert.match(workspace, /mutationSequence\.current \+= 1/);
  assert.match(workspace, /window\.removeEventListener\("ulms:session-expired", handleSessionExpired\)/);
});


test("active enrolment search is explicitly labelled, announces filtered counts and can be cleared", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /aria-label="Search active enrolments" type="search"/);
  assert.match(workspace, /\{search && <button type="button" className="btn secondary" onClick=\{\(\) => setSearch\(" "\)\}>Clear search<\/button>\}/);
  assert.match(workspace, /role="status" aria-live="polite">\{selectedRegisterReady \? `Showing \$\{visible\.length\} of \$\{enrollments\.length\} active record\(s\) for \$\{selectedOffering\.code\}`/);
  assert.match(workspace, /setSearch\(" "\)/);
});
