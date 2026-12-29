const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("learning gradebook is mounted as a tenant-keyed Teaching and Learning workspace", async () => {
  const [app, workspace] = await Promise.all([
    readFile(path.join(root, "App.tsx"), "utf8"),
    readFile(path.join(root, "LearningGradebookWorkspace.tsx"), "utf8")
  ]);
  assert.match(app, /import LearningGradebookWorkspace from "\.\/LearningGradebookWorkspace"/);
  assert.match(app, /label:"Learning gradebook"/);
  assert.match(app, /view==="learningGradebook"[\s\S]*?<LearningGradebookWorkspace key=\{activeTenant\|\|"no-active-tenant"\} request=\{request\}\/>/);
  assert.match(workspace, /\/learning\/assignments\//);
  assert.match(workspace, /gradebook\/scheme/);
  assert.match(workspace, /submissions\//);
  assert.match(workspace, /No sample courses are displayed/);
  assert.match(workspace, /immutable/);
});
