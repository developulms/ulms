import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./CommunicationsWorkspace.tsx", import.meta.url), "utf8");
test("communications centre keeps notice lifecycle and adds a localized template workspace", () => {
  assert.ok(app.includes('import CommunicationsWorkspace from "./CommunicationsWorkspace"'));
  assert.ok(app.includes('<CommunicationsWorkspace key={activeTenant||"no-active-tenant"} request={request}/>'));
  for (const phrase of ["Notices", "Templates", "Localized template composer", "Rendered preview", "Intl.getCanonicalLocales", "role=\"tablist\"", "Local draft"]) assert.ok(workspace.includes(phrase), "Missing " + phrase);
});
test("template preview does not imply server persistence or message delivery", () => {
  assert.ok(workspace.includes("does not persist, approve, publish or deliver templates"));
  assert.ok(workspace.includes("No send or publish action is exposed here"));
  assert.ok(workspace.includes("tenant-scoped API access"));
});
