import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isAcademicCourseList, isCourseOfferingList, isAcademicCourseMutationResult, isCourseOfferingMutationResult, isCourseOfferingLifecycleResult } from "./course-offering-contract.mjs";

const course = {
  _id: "course-1", tenantId: "tenant-a", code: "CS101", title: "Introduction to Computing",
  credits: 3, status: "active", version: 2, createdBy: "registrar-1", updatedBy: "registrar-1",
  createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T11:00:00.000Z"
};
const offering = {
  _id: "offering-1", tenantId: "tenant-a", code: "CS101-2027-T1", title: "Introduction to Computing",
  courseId: "course-1", academicTermId: "calendar-1:T1", organizationId: "department-1",
  status: "active", gradebookGuardRevision: 3,
  createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T11:00:00.000Z"
};

test("course and offering response contracts validate tenant records and lifecycle state", () => {
  assert.equal(isAcademicCourseList({ items: [course], limit: 100 }), true);
  assert.equal(isAcademicCourseList({ items: [{ ...course, tenantId: "other-tenant", credits: 0 }], limit: 100 }), false);
  assert.equal(isCourseOfferingList({ items: [offering], limit: 100 }), true);
  assert.equal(isCourseOfferingList({ items: [{ ...offering, maxEnrollment: 35 }], limit: 100 }), true);
  assert.equal(isCourseOfferingList({ items: [{ ...offering, maxEnrollment: 0 }], limit: 100 }), false);
  assert.equal(isCourseOfferingList({ items: [{ ...offering, maxEnrollment: null }], limit: 100 }), true);
  assert.equal(isCourseOfferingList({ items: [{ ...offering, status: "published" }], limit: 100 }), false);
});

test("course offering response contract tolerates legacy references but keeps them non-actionable", () => {
  const legacy = {
    _id: "legacy-offering", tenantId: "tenant-a", status: "active",
    createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T11:00:00.000Z"
  };
  assert.equal(isCourseOfferingList({ items: [legacy], limit: 100 }), true);
});

test("Courses navigation uses the dedicated live course and offering workspace", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(app.includes('import CourseOfferingWorkspace from "./CourseOfferingWorkspace"'));
  assert.ok(app.includes('view==="courses"?<CourseOfferingWorkspace'));
  assert.ok(workspace.includes('"/academic/courses?status=all&limit=100"'));
  assert.ok(workspace.includes('"/academic/course-offerings?status=all&limit=100"'));
  assert.ok(workspace.includes("Create academic course"));
  assert.ok(workspace.includes("Create course offering"));
  assert.ok(workspace.includes("Maximum enrolment (leave blank for unlimited)"));
  assert.ok(workspace.includes("buildCourseOfferingPayload"));
  assert.ok(workspace.includes("maxEnrollment: offeringMaxEnrollment"));
  assert.ok(workspace.includes("Close"));
  assert.ok(workspace.includes("Complete"));
  assert.ok(workspace.includes("Legacy reference — reconcile metadata before lifecycle actions"));
});


test("course and offering mutations only report verified success after the authoritative registries refresh", async () => {
  const workspace = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const load = useCallback\(async \(\): Promise<boolean> =>/);
  assert.match(workspace, /const refreshed = await load\(\)/);
  assert.match(workspace, /Course save was accepted, but the course and offering registries could not be refreshed/);
  assert.match(workspace, /Course-offering save was accepted, but the academic registries could not be refreshed/);
  assert.match(workspace, /The lifecycle request was accepted, but the academic registries could not be refreshed/);
  assert.ok(workspace.indexOf("const refreshed = await load()") < workspace.indexOf("Draft course updated."));
});

test("course and offering mutations cannot publish stale feedback after the workspace unmounts", async () => {
  const workspace = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const mutationSequence = useRef\(0\)/);
  assert.match(workspace, /const invalidatePendingWork = \(\) => \{[\s\S]*?sequence\.current \+= 1;[\s\S]*?mutationSequence\.current \+= 1/);
  for (const name of ["async function submitCourse", "async function submitOffering", "async function runAction"]) {
    const start = workspace.indexOf(name);
    const end = workspace.indexOf(name === "submitCourse" ? "function resetOfferingForm" : name === "submitOffering" ? "async function runAction" : "const actionNeedsReason", start);
    const action = workspace.slice(start, end);
    assert.match(action, /const mutation = \+\+mutationSequence\.current/);
    assert.match(action, /if \(mutation !== mutationSequence\.current\) return;/);
    assert.match(action, /if \(mutation === mutationSequence\.current\) setSaving\(false\)/);
  }
});

test("course and offering core registries remain available when calendar or organization support APIs fail", async () => {
  const workspace = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /Promise\.allSettled\(/);
  assert.match(workspace, /const coursesValid = courseResult\.status === "fulfilled" && isAcademicCourseList/);
  assert.match(workspace, /const offeringsValid = offeringResult\.status === "fulfilled" && isCourseOfferingList/);
  assert.match(workspace, /const calendarsValid = calendarResult\.status === "fulfilled" && isCalendarList/);
  assert.match(workspace, /setState\("ready"\);\s*setMessage\(\[/);
  assert.match(workspace, /Course and offering records remain available where their own APIs were verified\./);
});

test("course and offering creation and editing are gated by verified calendar and organization support", async () => {
  const workspace = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('tab === "courses" ? registryAvailability.courses !== "ready" || supportAvailability.organizations !== "ready" : registryAvailability.offerings !== "ready" || registryAvailability.courses !== "ready" || supportAvailability.calendars !== "ready" || supportAvailability.organizations !== "ready"'));
  assert.match(workspace, /supportAvailability\.organizations!=="ready"\|\|\(!offeringEditing&&supportAvailability\.calendars!=="ready"\)/);
  assert.match(workspace, /supportAvailability\.organizations === "ready" \? organizationById\.get\(course\.departmentId\)/);
});

test("course and offering registries remain independently usable when the other primary API is unavailable", async () => {
  const workspace = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const \[registryAvailability, setRegistryAvailability\] = useState\(\{ courses: "idle" as LoadState, offerings: "idle" as LoadState \}\)/);
  assert.match(workspace, /setRegistryAvailability\(\{ courses: courseState, offerings: offeringState \}\)/);
  assert.match(workspace, /setState\(coursesValid \|\| offeringsValid \? "ready" : unauthorized \? "unauthorized" : "unavailable"\)/);
  assert.match(workspace, /registryAvailability\.courses === "ready" \? courses\.length : "—"/);
  assert.match(workspace, /registryAvailability\.offerings === "ready" \? offerings\.length : "—"/);
  assert.match(workspace, /The other registry remains accessible when its own response is verified\./);
});

test("course and offering empty states distinguish unavailable APIs from verified empty registries", async () => {
  const workspace = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /registryAvailability\.courses !== "ready" \? <div className="empty">/);
  assert.match(workspace, /registryAvailability\.offerings !== "ready" \? <div className="empty">/);
  assert.match(workspace, /no empty catalogue is assumed/i);
  assert.match(workspace, /no empty register is assumed/i);
  assert.match(workspace, /registryAvailability\.courses !== "ready" \|\| supportAvailability\.organizations !== "ready"/);
  assert.match(workspace, /registryAvailability\.offerings !== "ready" \|\| registryAvailability\.courses !== "ready"/);
});


test("course and offering mutation responses must match the submitted payload and stable identity", () => {
  assert.equal(isAcademicCourseMutationResult(course, { code: "CS101", title: "Introduction to Computing", credits: 3 }), true);
  assert.equal(isAcademicCourseMutationResult(course, { code: "CS102" }), false);
  assert.equal(isAcademicCourseMutationResult({ ...course, tenantId: undefined }, { code: "CS101" }), false);
  assert.equal(isCourseOfferingMutationResult(offering, { courseId: "course-1", organizationId: "department-1" }), true);
  assert.equal(isCourseOfferingMutationResult(offering, { courseId: "course-2" }), false);
  assert.equal(isCourseOfferingMutationResult({ ...offering, status: "unknown" }, {}), false);
});

test("course and offering lifecycle responses confirm the exact record and requested state", () => {
  assert.equal(isAcademicCourseMutationResult({ ...course, status: "archived" }, { _id: "course-1", status: "archived" }), true);
  assert.equal(isAcademicCourseMutationResult({ ...course, status: "active" }, { _id: "course-1", status: "archived" }), false);
  assert.equal(isCourseOfferingLifecycleResult({ ...offering, status: "closed" }, "offering-1", "closed"), true);
  assert.equal(isCourseOfferingLifecycleResult({ ...offering, status: "closed" }, "offering-2", "closed"), false);
  assert.equal(isCourseOfferingLifecycleResult({ ...offering, status: "active" }, "offering-1", "closed"), false);
});

test("course and offering writes validate authoritative mutation responses before refreshing registries", async () => {
  const workspace = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const saved: unknown = await request<unknown>/);
  assert.match(workspace, /isAcademicCourseMutationResult\(saved, expectedCourse\)/);
  assert.match(workspace, /isCourseOfferingMutationResult\(saved, expectedOffering\)/);
  assert.match(workspace, /isCourseOfferingLifecycleResult\(updated, id, expectedStatus as AcademicCourseOffering\["status"\]\)/);
  assert.match(workspace, /The academic lifecycle response did not confirm the requested record and status/);
});


test("course and offering registers expose descriptive captions and explicit column header semantics", async () => {
  const source = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.equal((source.match(/<caption className="sr-only">/g) ?? []).length, 2);
  assert.match(source, /<caption className="sr-only">Academic course catalogue with credits, department, lifecycle status and available actions<\/caption>/);
  assert.match(source, /<caption className="sr-only">Academic course offering register with course, academic term, organization, lifecycle status and available actions<\/caption>/);
  assert.equal((source.match(/<th scope="col">/g) ?? []).length, 12);
});


test("course and offering workspace clears tenant-scoped registries and form state before reloading on institution switch", async () => {
  const workspace = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('window.addEventListener("ulms:tenant-context-changed", handleTenantChange)'));
  const start = workspace.indexOf("const handleTenantChange = () => {");
  const end = workspace.indexOf("const handleSessionExpired = () => {", start);
  const handler = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const expected of ["invalidatePendingWork();", "clearWorkspace();", 'setState("loading");', "void load();"]) assert.ok(handler.includes(expected), expected);
  for (const expected of ["setCourses([])", "setOfferings([])", "setCalendars([])", "setOrganizations([])", "setCourseEditing(null)", "setOfferingEditing(null)", "setActionTarget(null)"]) assert.ok(workspace.includes(expected), expected);
  assert.ok(workspace.includes('window.removeEventListener("ulms:tenant-context-changed", handleTenantChange)'));
});

test("course and offering workspace clears protected records and marks all registries unauthorized on session expiry", async () => {
  const workspace = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('window.addEventListener("ulms:session-expired", handleSessionExpired)'));
  const start = workspace.indexOf("const handleSessionExpired = () => {");
  const end = workspace.indexOf('window.addEventListener("ulms:tenant-context-changed"', start);
  const handler = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const expected of ['setState("unauthorized")', 'setRegistryAvailability({ courses: "unauthorized", offerings: "unauthorized" })', 'setSupportAvailability({ calendars: "unauthorized", organizations: "unauthorized" })', "clearWorkspace();"]) assert.ok(handler.includes(expected), expected);
  assert.ok(workspace.includes("Your session has expired. Sign in again to access course and offering records."));
  assert.ok(workspace.includes('window.removeEventListener("ulms:session-expired", handleSessionExpired)'));
});

test("course and offering filters have explicit accessible names, live result counts and a reset action", async () => {
 const source = await readFile(new URL("./CourseOfferingWorkspace.tsx", import.meta.url), "utf8");
 assert.ok(source.includes('aria-label={tab === "courses" ? "Search academic courses" : "Search course offerings"}'));
 assert.ok(source.includes('aria-label="Filter academic courses by status"'));
 assert.ok(source.includes('aria-label="Filter course offerings by status"'));
 assert.ok(source.includes('role="status" aria-live="polite">{registryAvailability.courses === "ready" ? `Showing ${visibleCourses.length} of ${courses.length} tenant courses`'));
 assert.ok(source.includes('role="status" aria-live="polite">{registryAvailability.offerings === "ready" ? `Showing ${visibleOfferings.length} of ${offerings.length} tenant offerings`'));
 assert.ok(source.includes('onClick={() => { setQuery(""); setCourseStatus("all"); setOfferingStatus("all"); }}>Clear filters</button>'));
});
