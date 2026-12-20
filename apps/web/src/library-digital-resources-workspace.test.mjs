import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./LibraryDigitalResourcesWorkspace.tsx", import.meta.url), "utf8");

test("digital resource workspace is mounted in the authenticated library route and keyed by tenant", () => {
  assert.match(app, /import LibraryDigitalResourcesWorkspace from "\.\/LibraryDigitalResourcesWorkspace"/);
  assert.match(app, /view==="library"\?<[\s\S]*?LibraryCatalogWorkspace[\s\S]*?LibraryDigitalResourcesWorkspace/);
  assert.match(app, /LibraryDigitalResourcesWorkspace key=\{\(activeTenant\|\|"no-active-tenant"\)\+":digital"\}/);
});

test("digital resource workspace consumes authenticated APIs and validates the server response", () => {
  assert.match(workspace, /\/library\/digital-resources\/available\?limit=100/);
  assert.match(workspace, /\/library\/catalog\?materialType=digital&limit=100/);
  assert.match(workspace, /\/library\/digital-resources/);
  assert.match(workspace, /isResourceList/);
  assert.match(workspace, /isCatalogList/);
  assert.match(workspace, /noopener noreferrer/);
  assert.match(workspace, /No sample resources are displayed/);
  assert.match(workspace, /library\.digital-resource\.access/);
});
