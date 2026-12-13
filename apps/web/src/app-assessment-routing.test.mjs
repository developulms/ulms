import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Assessment navigation opens the API-backed Gradebook workflow instead of the API-pending domain shell", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /\{id:"assessment",label:"Assessment",icon:"✓",api:true\}/);
  assert.match(app, /\(view==="gradebook"\|\|view==="assessment"\)\?<GradebookWorkspace/);
});
