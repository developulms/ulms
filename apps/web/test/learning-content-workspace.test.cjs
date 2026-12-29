const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const root = path.join(__dirname, "../src");

test("learning content management is available in the responsive Teaching and Learning workspace", async () => {
  const [app, workspace] = await Promise.all([
    readFile(path.join(root, "App.tsx"), "utf8"),
    readFile(path.join(root, "LearningContentWorkspace.tsx"), "utf8")
  ]);
  assert.match(app, /import LearningContentWorkspace from "\.\/LearningContentWorkspace"/);
  assert.match(app, /label:"Learning content"/);
  assert.match(app, /view==="learningContent"[\s\S]*?<LearningContentWorkspace key=\{activeTenant\|\|"no-active-tenant"\} request=\{request\}\/>/);
  assert.match(workspace, /\/learning\/content/);
  assert.match(workspace, /Publish latest draft/);
  assert.match(workspace, /Version history/);
  assert.match(workspace, /No sample content is displayed/);
});
