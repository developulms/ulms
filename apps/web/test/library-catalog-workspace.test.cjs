const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("library catalog workspace is mounted and uses authenticated tenant catalog APIs", async () => {
  const [app, workspace] = await Promise.all([
    readFile(path.join(root, "App.tsx"), "utf8"),
    readFile(path.join(root, "LibraryCatalogWorkspace.tsx"), "utf8")
  ]);
  assert.match(app, /import LibraryCatalogWorkspace from "\.\/LibraryCatalogWorkspace"/);
  assert.match(app, /view==="library"[\s\S]*?<LibraryCatalogWorkspace key=\{activeTenant\|\|"no-active-tenant"\} request=\{request\}\/>/);
  assert.match(workspace, /\/library\/catalog\?/);
  assert.match(workspace, /method: "POST"/);
  assert.match(workspace, /library\.catalog\.read/);
  assert.match(workspace, /library\.catalog\.create/);
  assert.match(workspace, /No sample records are displayed/);
  assert.match(workspace, /No synthetic production data/);
});
