import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  isAcademicProgramList, isFacultyResourceList, isAcademicCourseCatalog, isCurriculumList
} from "./curriculum-contract.mjs";

const program = { resourceId: "BSC-COMP", resourceType: "academic_program", displayName: "BSc Computer Science", status: "active" };
const course = { _id: "course-1", code: "CS101", title: "Computing", credits: 3, status: "active" };
const version = {
  _id: "curriculum-1", programId: "BSC-COMP", version: 1, title: "2027 Curriculum",
  effectiveFrom: "2027-09-01", status: "draft", updatedBy: "registrar-1",
  createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z",
  requirements: [{ courseId: "course-1", requirementType: "required", credits: 3 }]
};

test("academic structure routes to the API-backed programme and curriculum workspace", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("./CurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(app.includes('import CurriculumWorkspace from "./CurriculumWorkspace"'));
  assert.ok(app.includes('view==="academicStructure"?'));
  assert.ok(workspace.includes('"/academic/resources?resourceType=academic_program&status=active&limit=100"'));
  assert.ok(workspace.includes('"/academic/programs/" + encodeURIComponent(programId) + "/curricula"'));
  assert.ok(workspace.includes('"/" + action.kind'));
  assert.ok(workspace.includes('kind: "publish"'));
  assert.ok(workspace.includes('kind: "retire"'));
  assert.ok(workspace.includes("expectedUpdatedAt: editing.updatedAt"));
});

test("programme, faculty and active course references are validated before use", () => {
  assert.equal(isAcademicProgramList({ items: [program] }), true);
  assert.equal(isAcademicProgramList({ items: [{ ...program, resourceType: "student" }] }), false);
  assert.equal(isFacultyResourceList({ items: [{ resourceType: "faculty", resourceId: "SCI", displayName: "Faculty of Science", status: "active" }] }), true);
  assert.equal(isFacultyResourceList({ items: [{ resourceType: "department", resourceId: "SCI", displayName: "Department", status: "active" }] }), false);
  assert.equal(isAcademicCourseCatalog({ items: [course] }), true);
  assert.equal(isAcademicCourseCatalog({ items: [{ ...course, credits: NaN }] }), false);
});

test("curriculum history is program-bound and rejects duplicate versions, courses and unexpected fields", () => {
  assert.equal(isCurriculumList({ programId: "BSC-COMP", items: [version] }, "BSC-COMP"), true);
  assert.equal(isCurriculumList({ programId: "OTHER", items: [version] }, "BSC-COMP"), false);
  assert.equal(isCurriculumList({ programId: "BSC-COMP", items: [{ ...version, tenantId: "tenant-internal" }] }, "BSC-COMP"), false);
  assert.equal(isCurriculumList({ programId: "BSC-COMP", items: [{ ...version, requirements: [version.requirements[0], version.requirements[0]] }] }, "BSC-COMP"), false);
  assert.equal(isCurriculumList({ programId: "BSC-COMP", items: [version, { ...version, _id: "curriculum-2" }] }, "BSC-COMP"), false);
});


test("curriculum mutations only report verified success after programme and curriculum registries refresh", async () => {
  const workspace = await readFile(new URL("./CurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const loadBase = useCallback\(async \(\): Promise<boolean> =>/);
  assert.match(workspace, /const loadCurricula = useCallback\(async \(id: string\): Promise<boolean> =>/);
  assert.match(workspace, /programme and course registries could not be refreshed/);
  assert.match(workspace, /programme's curriculum register could not be refreshed/);
  assert.ok(workspace.indexOf("const refreshed = await loadCurricula(programId)") < workspace.indexOf("Draft curriculum version updated."));
});

test("curriculum mutations cannot publish stale results after programme change or workspace unmount", async () => {
  const source = await readFile(new URL("./CurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const mutationSequence = useRef\(0\)/);
  assert.match(source, /sequence\.current \+= 1/);
  assert.match(source, /mutationSequence\.current \+= 1/);
  assert.match(source, /ulms:tenant-context-changed/);
  assert.match(source, /ulms:session-expired/);
  assert.match(source, /window\.removeEventListener/);
  assert.match(source, /return \(\) => \{ mutationSequence\.current \+= 1; \}/);
  for (const name of ["async function submitProgram", "async function submitCurriculum", "async function confirmAction"]) {
    const start = source.indexOf(name);
    const end = source.indexOf(name === "submitProgram" ? "async function submitCurriculum" : name === "submitCurriculum" ? "async function confirmAction" : "return <div", start);
    const action = source.slice(start, end);
    assert.match(action, /const mutation = \+\+mutationSequence\.current/);
    assert.match(action, /if \(mutation !== mutationSequence\.current\) return;/);
    assert.match(action, /if \(mutation === mutationSequence\.current\) setSaving\(false\)/);
  }
});

test("curriculum prerequisites retain independent verified registries when another request fails", async () => {
  const workspace = await readFile(new URL("./CurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /Promise\.allSettled\(/);
  assert.match(workspace, /programs: programsState, courses: coursesState, faculties: facultiesState/);
  assert.match(workspace, /if \(programItems\) \{/);
  assert.match(workspace, /if \(courseItems\) setCourses\(courseItems\); else setCourses\(\[\]\)/);
  assert.match(workspace, /if \(facultyItems\) setFaculties\(facultyItems\); else setFaculties\(\[\]\)/);
  assert.match(workspace, /availability\.courses === "ready" \? courses\.length : "—"/);
  assert.match(workspace, /availability\.curricula === "ready" \? curricula\.length : "—"/);
});

test("curriculum forms are gated by the specific verified faculty, course and programme resources", async () => {
  const workspace = await readFile(new URL("./CurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /disabled=\{availability\.faculties !== "ready"\}/);
  assert.match(workspace, /disabled=\{availability\.programs !== "ready"\}/);
  assert.match(workspace, /disabled=\{availability\.courses !== "ready" \|\| courses\.length === 0\}/);
  assert.match(workspace, /availability\.curricula === "unavailable" \|\| availability\.curricula === "unauthorized"/);
  assert.match(workspace, /Curriculum history unavailable or unverified\. No empty result is assumed\./);
});

test("curriculum credit summaries are not fabricated from an unavailable course catalogue", async () => {
  const workspace = await readFile(new URL("./CurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /availability\.courses === "ready" \? <>Required credits:/);
  assert.match(workspace, /Credit totals unavailable until the active course catalogue is verified\./);
});


test("curriculum create, update, publish and retire validate authoritative mutation responses", async () => {
  const source = await readFile(new URL("./CurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const saved: unknown = await request<unknown>/);
  assert.match(source, /isCurriculumMutationResult\(saved, programId, body, editing\?\._id, "draft"\)/);
  assert.match(source, /const updated: unknown = await request<unknown>/);
  assert.match(source, /isCurriculumMutationResult\(updated, programId, expected, action\.record\._id, expectedStatus\)/);
  assert.match(source, /failed programme, version identity and requested-state validation/);
});


test("curriculum version register exposes a descriptive caption and explicit column header semantics", async () => {
  const source = await readFile(new URL("./CurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /<caption className="sr-only">Programme curriculum versions with effective period, course requirements, required credits, lifecycle status and available actions<\/caption>/);
  assert.equal((source.match(/<th scope="col">/g) ?? []).length, 7);
});


test("curriculum workspace clears tenant-scoped academic data and drafts on tenant/session lifecycle changes", async () => {
  const workspace = await readFile(new URL("./CurriculumWorkspace.tsx", import.meta.url), "utf8");
  for (const event of ["ulms:tenant-context-changed", "ulms:session-expired"]) {
    assert.ok(workspace.includes('window.addEventListener("' + event + '"'));
    assert.ok(workspace.includes('window.removeEventListener("' + event + '"'));
  }
  for (const invalidation of ["sequence.current += 1", "mutationSequence.current += 1"]) {
    assert.ok(workspace.includes(invalidation), invalidation);
  }
  for (const reset of [
    "setPrograms([])", "setCourses([])", "setFaculties([])", "setCurricula([])", 'setProgramId("")',
    'setQuery("")', "setShowProgramForm(false)", 'setProgramCode("")', 'setProgramName("")',
    'setFacultyId("")', "setShowCurriculumForm(false)", "setEditing(null)", 'setTitle("")',
    'setDescription("")', 'setEffectiveFrom("")', 'setEffectiveTo("")',
    'setRequirements([{ courseId: "", requirementType: "required", groupCode: "" }])',
    "setAction(null)", 'setReason("")', "setSaving(false)"
  ]) assert.ok(workspace.includes(reset), reset);
  assert.match(workspace, /setAvailability\(\{ programs: "unauthorized", courses: "unauthorized", faculties: "unauthorized", curricula: "unauthorized" \}\)/);
  assert.match(workspace, /void loadBase\(\)/);
});
