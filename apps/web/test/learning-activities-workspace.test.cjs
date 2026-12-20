const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const root = path.join(__dirname, "../src");

test("learning activities workspace exposes instructor lifecycle and learner completion states", async () => {
  const [app, workspace] = await Promise.all([
    readFile(path.join(root, "App.tsx"), "utf8"),
    readFile(path.join(root, "LearningActivitiesWorkspace.tsx"), "utf8")
  ]);
  assert.match(app, /import LearningActivitiesWorkspace from "\.\/LearningActivitiesWorkspace"/);
  assert.match(app, /label:"Learning activities"/);
  assert.match(app, /view==="learningActivities"[\s\S]*?<LearningActivitiesWorkspace key=\{activeTenant\|\|"no-active-tenant"\} request=\{request\}\/>/);
  assert.match(workspace, /\/learning\/activities\/me/);
  assert.match(workspace, /Mark complete/);
  assert.match(workspace, /Publish/);
});
