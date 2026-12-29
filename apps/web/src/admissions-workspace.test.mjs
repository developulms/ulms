import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isAdmissionApplication, isAdmissionApplicationList, isAdmissionsIntake, isAdmissionsIntakeList } from "./admissions-contract.mjs";

const intake = {
  _id: "intake-1", programId: "program-1", code: "2027-INTAKE-A", name: "September 2027 admissions",
  opensAt: "2026-12-01T00:00:00.000Z", closesAt: "2027-01-01T00:00:00.000Z",
  minimumQualificationScore: 60, acceptedQualificationCodes: ["DIPLOMA", "DEGREE"],
  status: "open", createdAt: "2026-11-01T00:00:00.000Z", updatedAt: "2026-11-01T00:00:00.000Z"
};
const application = {
  _id: "application-1", intakeId: "intake-1", programId: "program-1", applicantName: "Ada Applicant",
  contactEmail: "ada@example.edu", qualificationCode: "DIPLOMA", qualificationScore: 80,
  eligibilityStatus: "eligible", eligibilityReasons: [], status: "submitted",
  submittedAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z"
};

test("admissions workspace is routed and uses the tenant admissions API rather than fabricated records", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(app.includes('import AdmissionsWorkspace from "./AdmissionsWorkspace"'));
  assert.ok(app.includes('view==="admissions"?'));
  assert.ok(workspace.includes('"/admissions/intakes?limit=100"'));
  assert.ok(workspace.includes('"/admissions/applications?limit=100"'));
  assert.ok(workspace.includes('"/admissions/me/applications?limit=100"'));
  assert.ok(workspace.includes("eligibilityStatus"));
  assert.ok(workspace.includes("expectedUpdatedAt"));
});

test("admissions intake contracts reject invalid windows, status and over-disclosing fields", () => {
  assert.equal(isAdmissionsIntake(intake), true);
  assert.equal(isAdmissionsIntake({ ...intake, closesAt: intake.opensAt }), false);
  assert.equal(isAdmissionsIntake({ ...intake, minimumQualificationScore: 101 }), false);
  assert.equal(isAdmissionsIntake({ ...intake, status: "archived" }), false);
  assert.equal(isAdmissionsIntake({ ...intake, tenantId: "tenant-1" }), false);
  assert.equal(isAdmissionsIntakeList({ items: [intake], limit: 50 }), true);
});

test("admission application contracts validate eligibility, status and privacy boundaries", () => {
  assert.equal(isAdmissionApplication(application), true);
  assert.equal(isAdmissionApplication({ ...application, eligibilityStatus: "pending" }), false);
  assert.equal(isAdmissionApplication({ ...application, qualificationScore: 101 }), false);
  assert.equal(isAdmissionApplication({ ...application, applicantSubjectId: "subject-secret" }), false);
  assert.equal(isAdmissionApplication({ ...application, tenantId: "tenant-1" }), false);
  assert.equal(isAdmissionApplicationList({ items: [application], limit: 50 }), true);
});

test("admissions workspace exposes separate applicant and reviewer actions with reasoned decisions", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('"/admissions/applications/" + encodeURIComponent(item._id) + "/review"'));
  assert.ok(workspace.includes('"/admissions/applications/" + encodeURIComponent(selected._id) + "/decision"'));
  assert.ok(workspace.includes('"/admissions/applications/" + encodeURIComponent(item._id) + "/withdraw"'));
  assert.ok(workspace.includes('minimumScore'));
  assert.ok(workspace.includes("selected.eligibilityStatus !== \"eligible\""));
});

test("admissions mutations verify the relevant refreshed API view before reporting success", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /Promise<\{ intakes: boolean; applications: boolean; myApplications: boolean \}>/);
  assert.match(workspace, /return \{ intakes: intakesValid, applications: applicationsValid, myApplications: myApplicationsValid \}/);
  assert.match(workspace, /refreshed\.intakes \?/);
  assert.match(workspace, /refreshed\.applications \?/);
  assert.match(workspace, /refreshed\.myApplications \?/);
  assert.match(workspace, /could not be verified\. Refresh before retrying/);
  assert.match(workspace, /if \(current !== sequence\.current\) return \{ intakes: false, applications: false, myApplications: false \}/);
});

test("applicant self-service displays the recorded admission decision and lifecycle reason", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /item\.decisionReason/);
  assert.match(workspace, /item\.decidedAt/);
  assert.match(workspace, /item\.withdrawalReason/);
  assert.match(workspace, /Decision recorded/);
});

test("final applicant lifecycle states require their server-recorded reason and timestamp", () => {
  const accepted = { ...application, status: "accepted", decidedAt: "2026-12-12T12:00:00.000Z", decisionReason: "Admission approved." };
  const rejected = { ...application, status: "rejected", decidedAt: "2026-12-12T12:00:00.000Z", decisionReason: "Qualification evidence did not meet requirements." };
  const withdrawn = { ...application, status: "withdrawn", withdrawalReason: "Applicant requested withdrawal." };
  assert.equal(isAdmissionApplication(accepted), true);
  assert.equal(isAdmissionApplication(rejected), true);
  assert.equal(isAdmissionApplication(withdrawn), true);
  assert.equal(isAdmissionApplication({ ...accepted, decidedAt: undefined }), false);
  assert.equal(isAdmissionApplication({ ...accepted, decisionReason: "no" }), false);
  assert.equal(isAdmissionApplication({ ...withdrawn, withdrawalReason: undefined }), false);
});

test("applicant withdrawal requires and submits an explicit reason", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /Reason for withdrawal \(5–500 characters\)/);
  assert.match(workspace, /reason: withdrawalReason\.trim\(\)/);
  assert.match(workspace, /withdrawalReason\.trim\(\)\.length < 5/);
  assert.match(workspace, /withdrawalReason\.trim\(\)\.length > 500/);
  assert.doesNotMatch(workspace, /reason: "Applicant requested withdrawal\."/);
});


test("applicant and reviewer records resolve programme and intake references to readable labels", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const programLabel = \(id: string\) => programs\.find\(program => program\.resourceId === id\)\?\.displayName/);
  assert.match(workspace, /const intakeLabel = \(id: string\) => \{ const intake = intakes\.find\(item => item\._id === id\)/);
  assert.match(workspace, /programLabel\(item\.programId\).*intakeLabel\(item\.intakeId\)/s);
  assert.match(workspace, /programLabel\(withdrawalTarget\.programId\).*intakeLabel\(withdrawalTarget\.intakeId\)/s);
  assert.match(workspace, /<th scope="col">Programme \/ intake<\/th>/);
  assert.match(workspace, /colSpan=\{7\}>\{availability\.applications \? "No applications are available in the reviewer queue\." : "Reviewer queue records are unavailable or could not be verified\."\}/);
});

test("admissions mutations cannot publish stale results after workspace unmount", async () => {
  const source = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const mutationSequence = useRef\(0\)/);
  assert.match(source, /sequence\.current \+= 1/);
  assert.match(source, /mutationSequence\.current \+= 1/);
  for (const name of ["async function createIntake", "async function intakeAction", "async function submitApplication", "async function startReview", "async function submitDecision", "async function withdraw"]) {
    const start = source.indexOf(name);
    const end = source.indexOf(name === "async function createIntake" ? "async function intakeAction" :
      name === "async function intakeAction" ? "async function submitApplication" :
      name === "async function submitApplication" ? "async function startReview" :
      name === "async function startReview" ? "async function submitDecision" :
      name === "async function submitDecision" ? "async function withdraw" : "return <div", start);
    const action = source.slice(start, end);
    assert.match(action, /const mutation = \+\+mutationSequence\.current/);
    assert.match(action, /if \(mutation !== mutationSequence\.current\) return;/);
    assert.match(action, /if \(mutation === mutationSequence\.current\) setSaving\(false\)/);
  }
});


test("reviewer queue supports combined applicant search, intake and lifecycle filters", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /Search reviewer queue/);
  assert.match(workspace, /Application status/);
  assert.match(workspace, /filterStatus === "all" \|\| item\.status === filterStatus/);
  assert.match(workspace, /item\.applicantName, item\.contactEmail, item\.qualificationCode, item\._id/);
  assert.match(workspace, /availability\.applications \? `Showing \$\{visibleApplications\.length\} of \$\{applications\.length\} applications` : "Reviewer queue unavailable or response could not be verified\. Refresh before relying on this list\."/);
  assert.match(workspace, /value="under_review">Under review/);
  assert.match(workspace, /value="withdrawn">Withdrawn/);
});


test("admissions intake and application forms normalize and validate every field before API submission", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('import { normalizeAdmissionsApplicationInput, normalizeAdmissionsIntakeInput } from "./admissions-input.mjs"'));
  assert.match(workspace, /payload = normalizeAdmissionsIntakeInput\(/);
  assert.match(workspace, /payload = normalizeAdmissionsApplicationInput\(/);
  assert.match(workspace, /body: JSON\.stringify\(payload\)/);
  assert.match(workspace, /Check the admissions intake details/);
  assert.match(workspace, /Check the application details/);
});


test("admissions panels distinguish verified empty results from unavailable or invalid API responses", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const \[availability, setAvailability\] = useState\(\{ programs: false, intakes: false, applications: false, myApplications: false \}\)/);
  assert.match(workspace, /setAvailability\(\{ programs: programsValid, intakes: intakesValid, applications: applicationsValid, myApplications: myApplicationsValid \}\)/);
  assert.match(workspace, /availability\.intakes \? "No admissions intakes are available to this account\." : "Intake records are unavailable/);
  assert.match(workspace, /availability\.myApplications \? "No applications are linked to the authenticated account\." : "Your application list is unavailable/);
  assert.match(workspace, /availability\.applications \? "No applications are available in the reviewer queue\." : "Reviewer queue records are unavailable/);
  assert.match(workspace, /availability\.applications \? `Showing \$\{visibleApplications\.length\} of \$\{applications\.length\} applications` : "Reviewer queue unavailable/);
  assert.match(workspace, /availability\.intakes \? openIntakes\.length : "—"/);
  assert.match(workspace, /availability\.applications \? applications\.filter/);
  assert.match(workspace, /availability\.myApplications \? myApplications\.length : "—"/);
});

test("all admissions mutations validate the authoritative response identity and lifecycle state before reporting success", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const created: unknown = await request\("\/admissions\/intakes"/);
  assert.match(workspace, /!isAdmissionsIntake\(created\).*created\.programId !== payload\.programId/s);
  assert.match(workspace, /created\.status !== "draft"/);
  assert.match(workspace, /const updated: unknown = await request\("\/admissions\/intakes\//);
  assert.match(workspace, /updated\._id !== item\._id \|\| updated\.status !== action/);
  assert.match(workspace, /const created: unknown = await request\("\/admissions\/applications"/);
  assert.match(workspace, /!isAdmissionApplication\(created\).*created\.intakeId !== payload\.intakeId/s);
  assert.match(workspace, /created\.status !== "submitted"/);
  assert.match(workspace, /const reviewed: unknown = await request\("\/admissions\/applications\//);
  assert.match(workspace, /reviewed\._id !== item\._id \|\| reviewed\.status !== "under_review"/);
  assert.match(workspace, /const decided: unknown = await request\("\/admissions\/applications\//);
  assert.match(workspace, /decided\.status !== decision/);
  assert.match(workspace, /decided\.decisionReason !== decisionReason\.trim\(\)/);
  assert.match(workspace, /const withdrawn: unknown = await request\("\/admissions\/applications\//);
  assert.match(workspace, /withdrawn\.status !== "withdrawn"/);
  assert.match(workspace, /withdrawn\.withdrawalReason !== withdrawalReason\.trim\(\)/);
});


test("all admissions data tables expose descriptive captions and explicit column header semantics", async () => {
  const source = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.equal((source.match(/<caption className="sr-only">/g) ?? []).length, 3);
  for (const caption of ["Admissions intake register with programme, application window, eligibility rules, status and available actions", "Applications submitted by the authenticated applicant, including programme, eligibility, status and submission date", "Admissions reviewer queue showing applicants, qualifications, eligibility, application status and review actions"]) assert.ok(source.includes("<caption className=\"sr-only\">" + caption + "</caption>"));
  assert.equal((source.match(/<th scope="col">/g) ?? []).length, 19);
});


test("accepted admission exposes a separate authorized student-record provisioning step", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /async function provisionStudent\(item: AdmissionApplication\)/);
  assert.match(workspace, /admissions\.application\.provision/);
  assert.match(workspace, /item\.status === "accepted" \? \(item\.studentProvisioned === true \? <span[\s\S]*?Student record and identity link provisioned[\s\S]*?: <button[\s\S]*?Provision student record/);
  assert.match(workspace, /Identity-provider account creation and role grants remain governed by the identity workflow/);
  assert.match(workspace, /course enrolment remains a separate student-controlled step/i);
});

test("applicant-facing accepted status explains the membership and reviewer authorization preconditions", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /item\.status === "accepted" && <small role="note">\{item\.studentProvisioned === true \?/);
  assert.match(workspace, /Student record provisioning requires an active student tenant membership and separate reviewer authorization\./);
  assert.match(workspace, /alreadyProvisioned/);
  assert.match(workspace, /hand-off status is retained with the application/);
});


test("admissions workspace clears institution-scoped records and invalidates mutations on tenant switch", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('window.addEventListener("ulms:tenant-context-changed", handleTenantChange)'));
  for (const setter of ["setPrograms([])", "setIntakes([])", "setApplications([])", "setMyApplications([])", "setSelected(null)", "setWithdrawalTarget(null)", 'setWithdrawalReason("")']) assert.ok(workspace.includes(setter), setter);
  assert.ok(workspace.includes("mutationSequence.current += 1"));
  assert.ok(workspace.includes("Institution changed. Reloading admissions records and programme options for the active institution."));
  assert.ok(workspace.includes('window.removeEventListener("ulms:tenant-context-changed", handleTenantChange)'));
});

test("admissions workspace removes protected records and mutations on session expiry", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('window.addEventListener("ulms:session-expired", handleSessionExpired)'));
  assert.ok(workspace.includes('setAvailability({ programs: false, intakes: false, applications: false, myApplications: false })'));
  assert.ok(workspace.includes("Your session has expired. Sign in again to view or manage admissions records."));
  assert.ok(workspace.includes('window.removeEventListener("ulms:session-expired", handleSessionExpired)'));
});

test("student provisioning cannot publish stale results after tenant replacement, session expiry or unmount", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  const start = workspace.indexOf("async function provisionStudent");
  const end = workspace.indexOf("async function withdraw", start);
  const action = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start, "student provisioning action must remain a distinct lifecycle operation");
  assert.match(action, /const mutation = \+\+mutationSequence\.current/);
  assert.match(action, /if \(mutation !== mutationSequence\.current\) return;/);
  assert.match(action, /if \(mutation === mutationSequence\.current\) setSaving\(false\)/);
  assert.match(action, /provisioned !== true/);
  assert.match(action, /studentResourceId/);
  assert.match(action, /studentResourceId.*trim/s);
});


test("tenant and session transitions clear all admissions drafts and tenant-bound selections", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  const clearStart = workspace.indexOf("const clearWorkspace = () => {");
  const clearEnd = workspace.indexOf("\n    };", clearStart);
  assert.ok(clearStart >= 0 && clearEnd > clearStart, "shared security-context reset must exist");
  const reset = workspace.slice(clearStart, clearEnd);
  for (const setter of [
    'setProgramId("")', 'setIntakeId("")', 'setApplicantName("")',
    'setContactEmail("")', 'setQualificationCode("")', 'setQualificationScore("0")',
    'setIntakeCode("")', 'setIntakeName("")', 'setOpensAt("")', 'setClosesAt("")',
    'setMinimumScore("50")', 'setAcceptedCodes("DIPLOMA,DEGREE")',
    'setDecision("accepted")', 'setDecisionReason("")', 'setFilterIntake("")',
    'setFilterStatus("all")', 'setApplicationQuery("")'
  ]) assert.ok(reset.includes(setter), setter);
  assert.match(reset, /mutationSequence\.current \+= 1/);
  assert.match(reset, /sequence\.current \+= 1/);
});


test("admissions programme discovery uses the tenant institutional-resource registry contract", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  const controller = await readFile(new URL("../../../services/api/src/academic/institutional-resource.controller.ts", import.meta.url), "utf8");
  const service = await readFile(new URL("../../../services/api/src/academic/institutional-resource.service.ts", import.meta.url), "utf8");
  assert.match(workspace, /\/academic\/resources\?resourceType=academic_program&status=active&limit=100/);
  assert.match(controller, /@Controller\("academic\/resources"\)/);
  assert.match(controller, /@Get\(\)[\s\S]*resources\.list\(\{ resourceType, status, parentResourceType, parentResourceId, limit \}\)/);
  assert.match(service, /"academic_program"/);
  assert.match(service, /return \{ items, limit \}/);
  assert.match(workspace, /isAcademicProgramList\(programResult\.value\)/);
});

test("admissions intake creation explains an empty versus unavailable programme register", async () => {
  const workspace = await readFile(new URL("./AdmissionsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /programs\.length === 0/);
  assert.match(workspace, /availability\.programs \? "No active academic programmes are registered/);
  assert.match(workspace, /tenant academic programme register is unavailable or could not be verified/);
  assert.match(workspace, /disabled=\{saving \|\| !selectedProgram\}/);
});
