const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("template management workspace is mounted in tenant-keyed communications navigation", async () => {
  const [app, workspace] = await Promise.all([
    readFile(path.join(root, "App.tsx"), "utf8"),
    readFile(path.join(root, "CommunicationsTemplateWorkspace.tsx"), "utf8")
  ]);
  assert.match(app, /import CommunicationsTemplateWorkspace from "\.\/CommunicationsTemplateWorkspace"/);
  assert.match(app, /view==="communicationTemplates"[\s\S]*?<CommunicationsTemplateWorkspace key=\{activeTenant\|\|"no-active-tenant"\} request=\{request\}\/>/);
  assert.match(workspace, /\/communications\/templates/);
  assert.match(workspace, /Create draft template/);
  assert.match(workspace, /Manage versions/);
  assert.match(workspace, /Publish version/);
  assert.match(workspace, /No sample templates are displayed/);
});
