import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("institutional registry mutations cannot publish stale results after filter changes or unmount", async () => {
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const mutationSequence = useRef\(0\)/);
  assert.match(workspace, /sequence\.current \+= 1/);
  assert.match(workspace, /mutationSequence\.current \+= 1/);
  for (const name of ["async function create", "async function archiveResource"]) {
    const start = workspace.indexOf(name);
    const end = workspace.indexOf("\n  }", start);
    const action = workspace.slice(start, end);
    assert.match(action, /const mutation = \+\+mutationSequence\.current/);
    assert.match(action, /if \(mutation !== mutationSequence\.current\) return;/);
    assert.match(action, /if \(mutation === mutationSequence\.current\) setSaving\(false\)/);
  }
  assert.equal((workspace.match(/if \(mutation !== mutationSequence\.current\) return;/g) || []).length, 6);
});

test("institutional resource registry discloses when its 100-record response may be truncated", async () => {
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /rows\.length === 100/);
  assert.match(workspace, /This endpoint does not expose pagination/);
  assert.match(workspace, /additional matching records may exist beyond this view/);
  assert.match(workspace, /Showing \{visibleRows\.length\} of \{rows\.length\} loaded registry references/);
});


test("enrolment registration requires a student reference and withdrawal submits reason plus current version", async () => {
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /resourceType === "enrollment" \? \{ studentResourceId \} : \{\}/);
  assert.match(workspace, /Linked student resource ID \(required\)<input required/);
  assert.match(workspace, /async function confirmEnrollmentWithdrawal/);
  assert.match(workspace, /reason: reason\?\.trim\(\), expectedUpdatedAt: row\.updatedAt/);
  assert.match(workspace, /Withdrawal reason<textarea required minLength=\{5\} maxLength=\{500\}/);
  assert.match(workspace, /The active course offering and student identity records are not deleted/);
});


test("institutional resource register table has a descriptive caption and explicit column header semantics", async () => {
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /<caption className="sr-only">Institutional resource register with resource type, identifier, parent reference, lifecycle status, last update and available actions<\/caption>/);
  assert.equal((workspace.match(/<th scope="col">/g) ?? []).length, 6);
});


test("institutional registry clears tenant-scoped rows and pending mutations before reloading on institution change", async () => {
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /window\.addEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
  const start = workspace.indexOf("const handleTenantChange = () => {");
  const end = workspace.indexOf("const handleSessionExpired = () => {", start);
  const handler = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const expected of ["clearProtectedRegistry();", "void load();"]) assert.ok(handler.includes(expected), expected);
  assert.match(workspace, /const clearProtectedRegistry = \(\) => \{[\s\S]*?setRows\(\[\]\)/);
  assert.match(workspace, /window\.removeEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
});

test("institutional registry clears protected records and requires sign-in when the session expires", async () => {
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /window\.addEventListener\("ulms:session-expired", handleSessionExpired\)/);
  const start = workspace.indexOf("const handleSessionExpired = () => {");
  const end = workspace.indexOf('window.addEventListener("ulms:tenant-context-changed"', start);
  const handler = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const expected of ["clearProtectedRegistry();", 'setState("unauthorized");', "Your session has expired. Sign in again to access institutional resource records."]) assert.ok(handler.includes(expected), expected);
  assert.match(workspace, /sequence\.current \+= 1/);
  assert.match(workspace, /mutationSequence\.current \+= 1/);
  assert.match(workspace, /window\.removeEventListener\("ulms:session-expired", handleSessionExpired\)/);
});


test("institutional registry clears protected rows and in-progress forms on tenant replacement", async () => {
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /window\.addEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
  const start = workspace.indexOf("const handleTenantChange = () => {");
  const end = workspace.indexOf("const handleSessionExpired = () => {", start);
  const handler = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /clearProtectedRegistry\(\)/);
  assert.match(handler, /void load\(\)/);
  for (const expected of ["setRows([])", 'setResourceId("")', 'setDisplayName("")', 'setParentResourceType("")', 'setParentResourceId("")', 'setStudentResourceId("")', "setArchiveTarget(null)", 'setArchiveReason("")']) assert.ok(workspace.includes(expected), expected);
  assert.match(workspace, /window\.removeEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
});

test("institutional registry clears protected data and requires sign-in after session expiry", async () => {
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /window\.addEventListener\("ulms:session-expired", handleSessionExpired\)/);
  const start = workspace.indexOf("const handleSessionExpired = () => {");
  const end = workspace.indexOf('window.addEventListener("ulms:tenant-context-changed"', start);
  const handler = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /clearProtectedRegistry\(\)/);
  assert.match(handler, /setState\("unauthorized"\)/);
  assert.match(handler, /Your session has expired\. Sign in again to access institutional resource records\./);
  assert.match(workspace, /window\.removeEventListener\("ulms:session-expired", handleSessionExpired\)/);
});
