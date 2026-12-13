import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Assessment navigation opens the API-backed Gradebook workflow instead of the API-pending domain shell", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /\{id:"assessment",label:"Assessment",icon:"✓",api:true\}/);
  assert.match(app, /\(view==="gradebook"\|\|view==="assessment"\)\?<GradebookWorkspace/);
});

test("sidebar API indicators include every verified API-backed academic and platform destination", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  for (const entry of [
    '{id:"calendar",label:"Academic calendars",icon:"▦",api:true}',
    '{id:"calendarPolicies",label:"Academic calendar policies",icon:"⚖",api:true}',
    '{id:"organizations",label:"Organizations",icon:"⌘",api:true}',
    '{id:"institutionalResources",label:"Institutional resources",icon:"▦",api:true}',
    '{id:"courses",label:"Courses & offerings",icon:"▧",api:true}',
    '{id:"enrolment",label:"Enrolment",icon:"⇄",api:true}',
    '{id:"assessment",label:"Assessment",icon:"✓",api:true}',
    '{id:"gradebook",label:"Gradebook",icon:"▤",api:true}',
    '{id:"admissions",label:"Admissions & applicants",icon:"⇥",api:true}',
    '{id:"academicStructure",label:"Academic structure & curriculum",icon:"▧",api:true}',
    '{id:"audit",label:"Platform audit events",icon:"◷",api:true}'
  ]) assert.ok(app.includes(entry), "missing API indicator for " + entry);
});
