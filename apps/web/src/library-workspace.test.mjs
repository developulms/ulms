import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./LibraryWorkspace.tsx", import.meta.url), "utf8");

test("library catalog workspace is mounted in the authenticated application", () => {
  assert.match(app, /import LibraryWorkspace from "\.\/LibraryWorkspace"/);
  assert.match(app, /view==="library"\?<><Heading view=\{view\}\/\><LibraryWorkspace/);
});

test("library workspace uses the tenant-authenticated catalog API", () => {
  assert.match(workspace, /request\("\/library\/catalog\?/);
  assert.match(workspace, /request\("\/library\/catalog"/);
  assert.match(workspace, /ulms:tenant-context-changed/);
  assert.match(workspace, /ulms:session-expired/);
  assert.match(workspace, /tenant-scoped API/);
  assert.match(workspace, /role="status"/);
});
