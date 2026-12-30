import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./DomainWorkspace.tsx", import.meta.url), "utf8");

test("generic domain workspaces disclose integration state and never claim transaction readiness", () => {
  assert.match(source, /eyebrow="INTEGRATION REQUIRED"/);
  assert.match(source, /Not connected · unavailable for transactions/);
  assert.match(source, /Not executable yet/);
  assert.match(source, /This interface does not simulate successful transactions/);
});

test("generic domain workspaces expose the complete keyboard-operable workspace navigation", () => {
  for (const tab of ["overview", "workflows", "modules", "governance"]) {
    assert.ok(source.includes('"'+tab+'"'), "Missing "+tab+" workspace tab");
  }
  assert.match(source, /ArrowLeft/);
  assert.match(source, /ArrowRight/);
  assert.match(source, /aria-selected=\{tab===item\}/);
  assert.match(source, /aria-controls=/);
});

test("generic domain workspaces state the server-authoritative tenant and access boundaries", () => {
  assert.match(source, /Server-side RBAC\/ABAC/);
  assert.match(source, /trusted tenant context/);
  assert.match(source, /immutable audit/);
  assert.match(source, /Tenant and user isolation is mandatory/);
});

test("generic domain workspaces do not manufacture business records or successful API state", () => {
  assert.match(source, /No sample records are shown/);
  assert.match(source, /API pending/);
  assert.match(source, /Backend operation and permission contract required/);
  assert.doesNotMatch(source, /setApiState\(["']ready["']\)/);
});

test("selected domain modules open their module-specific registered workspace", () => {
  assert.match(source, /getModuleWorkspaceRoute\(selected\.workstream, selected\.id\)/);
  assert.match(source, /const route = getModuleWorkspaceRoute\(selected\.workstream, selected\.id\)/);
  assert.match(source, /Open \{selected\.name\} workspace/);
});
