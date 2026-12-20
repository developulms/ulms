const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("communication template workspace is navigable and uses tenant template APIs", async () => {
  const [app, workspace] = await Promise.all([
    readFile(path.join(root, "App.tsx"), "utf8"),
    readFile(path.join(root, "CommunicationsTemplateWorkspace.tsx"), "utf8")
  ]);
  assert.match(app, /import CommunicationsTemplateWorkspace from "\.\/CommunicationsTemplateWorkspace"/);
  assert.match(app, /id:"communicationTemplates",label:"Communication templates"/);
  assert.match(app, /view==="communicationTemplates"[\s\S]*?<CommunicationsTemplateWorkspace key=\{activeTenant\|\|"no-active-tenant"\} request=\{request\}\/>/);
  assert.match(workspace, /\/communications\/templates/);
  assert.match(workspace, /\/versions/);
  assert.match(workspace, /expectedUpdatedAt/);
  assert.match(workspace, /No sample templates are displayed/);
  assert.match(workspace, /Published version/);
});
