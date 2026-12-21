import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./LibraryWorkspace.tsx", import.meta.url), "utf8");

test("library catalog workspace is mounted in the authenticated application", () => {
  assert.match(app, /import LibraryWorkspace from "\.\/LibraryWorkspace"/);
  assert.match(app, /view==="library"\?<><Heading view=\{view\} \/><LibraryWorkspace/);
});

test("library workspace uses the tenant-authenticated catalog API", () => {
  assert.match(workspace, /request\("\/library\/catalog\?/);
  assert.match(workspace, /request\("\/library\/catalog"/);
  assert.match(workspace, /library\.catalog\.read/);
  assert.match(workspace, /library\.catalog\.create/);
  assert.match(workspace, /aria-label="Library catalog workspace"/);
  assert.match(workspace, /role="status"/);
});
