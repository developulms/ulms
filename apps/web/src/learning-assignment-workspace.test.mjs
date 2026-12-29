import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isLearningAssignment, isLearningAssignmentList, isLearningSubmission, isLearningSubmissionList } from "./learning-contract.mjs";

const now="2026-12-14T00:00:00.000Z";
const submission={_id:"submission-1",assignmentId:"assignment-1",courseOfferingId:"offering-1",responseText:"My answer",status:"submitted",attempt:1,feedback:null,reviewedAt:null,createdAt:now,updatedAt:now};
const assignment={_id:"assignment-1",courseOfferingId:"offering-1",title:"Research task",instructions:"Submit a short response.",dueAt:null,status:"published",createdAt:now,updatedAt:now,submission};

test("learning contracts reject invalid lifecycle values and unexpected identity fields",()=>{
 assert.equal(isLearningAssignment(assignment),true);
 assert.equal(isLearningSubmission(submission),true);
 assert.equal(isLearningAssignment({...assignment,tenantId:"tenant-a"}),false);
 assert.equal(isLearningAssignment({...assignment,status:"invented"}),false);
 assert.equal(isLearningAssignment({...assignment,submission:{...submission,attempt:0}}),false);
 assert.equal(isLearningSubmission({...submission,reviewedBy:"private-user"}),false);
 assert.equal(isLearningAssignmentList({items:[assignment],limit:200}),true);
 assert.equal(isLearningSubmissionList({items:[submission],limit:200}),true);
 assert.equal(isLearningAssignmentList({items:[{...assignment,dueAt:"not-a-date"}],limit:200}),false);
});

test("learning workspace is routed in student and learning workspaces and calls real APIs",async()=>{
 const app=await readFile(new URL("./App.tsx",import.meta.url),"utf8");
 const workspace=await readFile(new URL("./LearningWorkspace.tsx",import.meta.url),"utf8");
 assert.ok(app.includes('import LearningWorkspace from "./LearningWorkspace"'));
 assert.ok(app.includes('view==="learning"?'));
 assert.ok(app.includes('view==="studentPortal"?'));
 for(const endpoint of ["/learning/assignments/me","/learning/assignments","/submissions","/review"])assert.ok(workspace.includes(endpoint));
 assert.match(workspace,/isLearningAssignmentList/);
 assert.match(workspace,/isLearningSubmissionList/);
 assert.match(workspace,/expectedUpdatedAt/);
 assert.doesNotMatch(workspace,/fixture|mockData|hardcodedAssignment/i);
});


test("student assignment deadlines are enforced in the workspace before submission while the API remains authoritative", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /import \{ isAssignmentPastDue \} from "\.\/learning-deadline\.mjs"/);
 assert.match(workspace, /The submission deadline has passed\. The server will not accept a late submission\./);
 assert.match(workspace, /Deadline passed\. Submissions are closed for this assignment\./);
 assert.match(workspace, /isAssignmentPastDue\(assignment\.dueAt\)/);
 assert.match(workspace, /isAssignmentPastDue\(selectedAssignment\.dueAt\)/);
 assert.match(workspace, /assignment\.submission\?\.status !== "reviewed"/);
});

test("student deadline helper handles no deadline, exact deadline boundary, overdue and invalid dates", async () => {
 const { isAssignmentPastDue } = await import("./learning-deadline.mjs");
 const deadline = Date.parse("2026-12-14T12:00:00.000Z");
 assert.equal(isAssignmentPastDue(null, deadline + 1), false);
 assert.equal(isAssignmentPastDue(undefined, deadline + 1), false);
 assert.equal(isAssignmentPastDue("2026-12-14T12:00:00.000Z", deadline), false);
 assert.equal(isAssignmentPastDue("2026-12-14T12:00:00.000Z", deadline + 1), true);
 assert.equal(isAssignmentPastDue("invalid", deadline + 1), false);
});

 
test("learning instructor workspace exposes close only for published assignments and refreshes verified state", async()=>{
 const workspace=await readFile(new URL("./LearningWorkspace.tsx",import.meta.url),"utf8");
 assert.match(workspace,/async function closeAssignment\(assignment: LearningAssignment\)/);
 assert.match(workspace,/\/learning\/assignments\/\" \+ encodeURIComponent\(assignment\._id\) \+ \"\/close/);
 assert.match(workspace,/assignment\.status === "published" && <button[^]*?Close assignment/s);
 assert.match(workspace,/result\.status !== "closed"/);
 assert.match(workspace,/The assignment was closed, but the refreshed offering list could not be verified\./);
});


test("learning assignment creation preserves a saved draft when publishing fails and exposes a retry action", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /created\.status !== "draft"/);
 assert.match(workspace, /The assignment draft was saved, but publishing did not complete/);
 assert.match(workspace, /async function publishAssignment\(assignment: LearningAssignment\)/);
 assert.match(workspace, /assignment\.status === "draft" && <button[^]*?Publish draft/s);
 assert.match(workspace, /result\.status !== "published"/);
});


test("student submission writes validate the returned submission before updating verified assignment state", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /isLearningSubmission, isLearningSubmissionList/);
 assert.match(workspace, /const saved: unknown = await request\("\/learning\/assignments\/" \+ encodeURIComponent\(assignmentId\) \+ "\/submissions"/);
 assert.match(workspace, /!isLearningSubmission\(saved\) \|\| saved\.assignmentId !== assignmentId/);
 assert.match(workspace, /submission: saved/);
 assert.match(workspace, /Your submission was saved and verified\./);
 assert.doesNotMatch(workspace, /await load\(\);\s*setMessage\("Your submission was saved\."\)/);
});

test("instructor review writes validate the returned submission identity and requested lifecycle state", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /const reviewed: unknown = await request\("\/learning\/submissions\/"/);
 assert.match(workspace, /!isLearningSubmission\(reviewed\)/);
 assert.match(workspace, /reviewed\._id !== submission\._id/);
 assert.match(workspace, /reviewed\.assignmentId !== requestedAssignmentId/);
 assert.match(workspace, /reviewed\.status !== decision/);
 assert.match(workspace, /Submission reviewed and verified\./);
 assert.match(workspace, /Submission returned for revision and verified\./);
});


test("student assignment refresh ignores stale tenant/session responses and invalidates reads on cleanup", async () => {
 const workspace=await readFile(new URL("./LearningWorkspace.tsx",import.meta.url),"utf8");
 assert.match(workspace,/const assignmentLoadSequence = useRef\(0\)/);
 assert.match(workspace,/const sequence = \+\+assignmentLoadSequence\.current/);
 assert.match(workspace,/if \(sequence !== assignmentLoadSequence\.current\) return;/);
 assert.match(workspace,/const invalidatePendingWork = \(\) => \{/);
 assert.match(workspace,/assignmentLoadSequence\.current \+= 1/);
 assert.match(workspace,/instructorAssignmentLoadSequence\.current \+= 1/);
 assert.match(workspace,/instructorOfferingContextSequence\.current \+= 1/);
 assert.match(workspace,/submissionLoadSequence\.current \+= 1/);
 assert.match(workspace,/window\.removeEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
 assert.match(workspace,/window\.removeEventListener\("ulms:session-expired", handleSessionExpired\)/);
 assert.match(workspace,/setMessage\(""\);[\s\S]*request\("\/learning\/assignments\/me"\)/);
});


test("instructor assignment refreshes are sequence-guarded and bound to the requested course offering", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /const instructorAssignmentLoadSequence = useRef\(0\)/);
 assert.match(workspace, /const requestedOfferingId = courseOfferingId\.trim\(\)/);
 assert.match(workspace, /const sequence = \+\+instructorAssignmentLoadSequence\.current/);
 assert.match(workspace, /if \(sequence !== instructorAssignmentLoadSequence\.current\) return;/);
 assert.match(workspace, /item\.courseOfferingId !== requestedOfferingId/);
 assert.match(workspace, /function changeCourseOfferingId\(value: string\)/);
 assert.match(workspace, /function changeCourseOfferingId\(value: string\) \{[\s\S]*?setBusy\(false\);/);
 assert.match(workspace, /instructorAssignmentLoadSequence\.current \+= 1/);
 assert.match(workspace, /instructorAssignmentLoadSequence\.current \+= 1;\s+instructorOfferingContextSequence\.current \+= 1;/);
 assert.match(workspace, /onChange=\{event => changeCourseOfferingId\(event\.target\.value\)\}/);
});


test("instructor mutations cannot publish or update another offering after the selected scope changes", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /const instructorOfferingContextSequence = useRef\(0\)/);
 assert.match(workspace, /instructorOfferingContextSequence\.current \+= 1/);
 assert.match(workspace, /const contextSequence = instructorOfferingContextSequence\.current/);
 assert.match(workspace, /if \(contextSequence !== instructorOfferingContextSequence\.current\) return;/);
 assert.match(workspace, /created\.courseOfferingId !== requestedOfferingId/);
 assert.match(workspace, /published\.courseOfferingId !== requestedOfferingId/);
 assert.match(workspace, /result\.courseOfferingId !== assignment\.courseOfferingId/);
 assert.match(workspace, /refreshed\.items\.some\(item => item\.courseOfferingId !== assignment\.courseOfferingId\)/);
 assert.match(workspace, /if \(contextSequence === instructorOfferingContextSequence\.current\) setBusy\(false\)/);
});


test("instructor submission review reads ignore stale responses and reject cross-assignment payloads", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /const submissionLoadSequence = useRef\(0\)/);
 assert.match(workspace, /const sequence = \+\+submissionLoadSequence\.current/);
 assert.match(workspace, /if \(sequence !== submissionLoadSequence\.current\) return false;/);
 assert.match(workspace, /item\.assignmentId !== requestedAssignmentId/);
 assert.match(workspace, /if \(sequence === submissionLoadSequence\.current\) setBusy\(false\)/);
 assert.match(workspace, /submissionLoadSequence\.current \+= 1; setSubmissions\(\[\]\); setMessage\(""\); setBusy\(false\)/);
});


test("instructor review mutations are invalidated when assignment selection or workspace context changes", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 const review = workspace.slice(workspace.indexOf("async function review("), workspace.indexOf("\n  return <section", workspace.indexOf("async function review(")));
 assert.match(review, /const requestedAssignmentId = selected\.trim\(\)/);
 assert.match(review, /submission\.assignmentId !== requestedAssignmentId/);
 assert.match(review, /const contextSequence = instructorOfferingContextSequence\.current/);
 assert.match(review, /const reviewSequence = submissionLoadSequence\.current/);
 assert.match(review, /if \(contextSequence !== instructorOfferingContextSequence\.current \|\| reviewSequence !== submissionLoadSequence\.current\) return;/);
 assert.match(review, /reviewed\.assignmentId !== requestedAssignmentId/);
 assert.match(review, /const refreshed = await openSubmissions\(requestedAssignmentId\)/);
 assert.match(review, /if \(contextSequence === instructorOfferingContextSequence\.current && refreshed\)/);
 assert.match(review, /if \(contextSequence === instructorOfferingContextSequence\.current && reviewSequence === submissionLoadSequence\.current\) setBusy\(false\)/);
});

test("submission reloads return verification status so stale review actions cannot announce success", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 const loader = workspace.slice(workspace.indexOf("async function openSubmissions("), workspace.indexOf("\n  async function review(", workspace.indexOf("async function openSubmissions(")));
 assert.match(loader, /Promise<boolean>/);
 assert.match(loader, /if \(!requestedAssignmentId\) return false/);
 assert.match(loader, /setSubmissions\(result\.items\);\s*return true/);
 assert.match(loader, /setMessage\(error instanceof Error \? error\.message : "Submissions could not be loaded; instructor permission is required\."\);\s*return false/);
});


test("student and instructor assignment tables have descriptive captions and explicit column header semantics", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /<caption className="sr-only">Student assignment register showing assignment details, due date, publication status and the learner submission and feedback state<\/caption>/);
 assert.match(workspace, /<caption className="sr-only">Instructor assignment register showing assignment title, publication status, identifier and available review or publication actions<\/caption>/);
 assert.equal((workspace.match(/<th scope="col">/g) ?? []).length, 8);
});


test("repeated instructor assignment and submission actions expose contextual accessible names", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.ok(workspace.includes('aria-label={"Review submissions for " + assignment.title + " (" + assignment._id + ")"}'));
 assert.ok(workspace.includes('aria-label={"Publish draft assignment " + assignment.title + " (" + assignment._id + ")"}'));
 assert.ok(workspace.includes('aria-label={"Close assignment " + assignment.title + " (" + assignment._id + ")"}'));
 assert.ok(workspace.includes('aria-label={"Return submission " + submission._id + " attempt " + submission.attempt + " for revision"}'));
 assert.ok(workspace.includes('aria-label={"Mark submission " + submission._id + " attempt " + submission.attempt + " reviewed"}'));
 assert.match(workspace, /onClick=\{\(\) => void openSubmissions\(assignment\._id\)\}/);
 assert.match(workspace, /onClick=\{\(\) => void publishAssignment\(assignment\)\}/);
 assert.match(workspace, /onClick=\{\(\) => void closeAssignment\(assignment\)\}/);
 assert.match(workspace, /onClick=\{\(\) => void review\(submission, \"returned\"\)\}/);
 assert.match(workspace, /onClick=\{\(\) => void review\(submission, \"reviewed\"\)\}/);
});


test("Learning workspace clears student and instructor records and pending work on institution switch", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 const start = workspace.indexOf("const handleTenantChange = () => {");
 const end = workspace.indexOf("const handleSessionExpired = () => {", start);
 const handler = workspace.slice(start, end);
 assert.ok(start >= 0 && end > start);
 for (const expected of ["clearTenantScopedLearningState();", 'setState("loading");', "void load();"]) assert.ok(handler.includes(expected), expected);
 for (const expected of ["setItems([])", "setInstructorAssignments([])", "setSubmissions([])", 'setSelected("")', 'setCourseOfferingId("")', 'setResponse("")', 'setFeedback("")']) assert.ok(workspace.includes(expected), expected);
});

test("Learning workspace clears protected assignment and submission records on session expiry", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 const start = workspace.indexOf("const handleSessionExpired = () => {");
 const end = workspace.indexOf('window.addEventListener("ulms:tenant-context-changed"', start);
 const handler = workspace.slice(start, end);
 assert.ok(start >= 0 && end > start);
 assert.ok(handler.includes("clearTenantScopedLearningState();"));
 assert.ok(handler.includes('setState("unavailable");'));
 assert.ok(handler.includes("Your session has expired. Sign in again to access course offerings, assignments and submissions."));
 assert.match(workspace,/window\.addEventListener\("ulms:session-expired", handleSessionExpired\)/);
});


test("student submission mutations cannot publish a prior tenant, session or selected-assignment response", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /const submissionMutationSequence = useRef\(0\)/);
 assert.match(workspace, /submissionMutationSequence\.current \+= 1/);
 assert.match(workspace, /function selectSubmissionAssignment\(assignmentId: string\)/);
 assert.match(workspace, /const assignmentId = selected/);
 assert.match(workspace, /if \(mutation !== submissionMutationSequence\.current\) return;/);
 assert.match(workspace, /if \(mutation === submissionMutationSequence\.current\) setBusy\(false\)/);
 assert.match(workspace, /onFocus=\{\(\) => selectSubmissionAssignment\(assignment\._id\)\}/);
});


test("student assignment search filters verified assignments, announces counts and can be cleared", async () => {
 const workspace = await readFile(new URL("./LearningWorkspace.tsx", import.meta.url), "utf8");
 assert.ok(workspace.includes('const [studentAssignmentSearch, setStudentAssignmentSearch] = useState("");'));
 assert.ok(workspace.includes("const filteredStudentAssignments = visibleStudentAssignments.filter"));
 assert.ok(workspace.includes('aria-label="Search student assignments" type="search"'));
 assert.ok(workspace.includes("Showing ${filteredStudentAssignments.length} of ${visibleStudentAssignments.length} assignment(s)"));
 assert.ok(workspace.includes('onClick={() => setStudentAssignmentSearch("")}>Clear search</button>'));
 assert.ok(workspace.includes("No assignments match this search."));
 assert.ok(workspace.includes('setStudentAssignmentSearch("")'));
});
