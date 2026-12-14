import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("institutional registry mutations cannot publish stale results after filter changes or unmount", async () => {
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const mutationSequence = useRef\(0\)/);
  assert.match(workspace, /sequence\.current \+= 1; mutationSequence\.current \+= 1/);
  for (const name of ["async function create", "async function archive"]) {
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


test("institutional resource create and archive validate authoritative API responses before refreshing", async () => {
  const workspace = await readFile(new URL("./InstitutionalResourceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const created: unknown = await request<unknown>/);
  assert.match(workspace, /isInstitutionalResourceMutationResult\(created, \{ \.\.\.payload, status: "active" \}\)/);
  assert.match(workspace, /const archived: unknown = await request<unknown>/);
  assert.match(workspace, /isInstitutionalResourceArchiveResult\(archived, row\.resourceType, row\.resourceId\)/);
  assert.match(workspace, /failed tenant-scoped identity, parent and active-state validation/);
  assert.match(workspace, /failed resource identity and archived-state validation/);
});
