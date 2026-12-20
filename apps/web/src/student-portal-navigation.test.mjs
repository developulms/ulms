import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { STUDENT_DESTINATIONS, getStudentDestinationNavigation } from "./student-portal-navigation.mjs";

test("student portal exposes each major learner service destination once", () => {
  const views = STUDENT_DESTINATIONS.map(item => item.view);
  assert.equal(new Set(views).size, views.length);
  for (const required of ["learning", "assessment", "records", "timetableAttendance", "finance", "library", "communications", "studentServices"]) {
    assert.ok(views.includes(required), "Missing student destination: " + required);
  }
});

test("student portal readiness is explicit and never claims planned services are connected", () => {
  for (const item of STUDENT_DESTINATIONS) {
    assert.ok(["partial", "planned"].includes(item.readiness));
    assert.ok(item.label && item.detail);
  }
  assert.deepEqual(STUDENT_DESTINATIONS.filter(item => item.readiness === "planned").map(item => item.view).sort(),
    ["communications", "finance", "library", "studentServices", "timetableAttendance"].sort());
});

test("every student workspace destination resolves to a registered application view", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const declaration = app.match(/type View = ([^;]+);/);
  assert.ok(declaration, "Application View union must be present");
  const registeredViews = new Set([...declaration[1].matchAll(/"([^"]+)"/g)].map(match => match[1]));
  for (const destination of STUDENT_DESTINATIONS) {
    const navigation = getStudentDestinationNavigation(destination);
    if (navigation.type === "workspace") {
      assert.ok(registeredViews.has(navigation.target),
        destination.view + " points to missing application view " + navigation.target);
    }
  }
});

test("assessment opens the student learning workspace and records anchor targets released results", () => {
  const assessment = STUDENT_DESTINATIONS.find(item => item.view === "assessment");
  const records = STUDENT_DESTINATIONS.find(item => item.view === "records");
  assert.deepEqual(getStudentDestinationNavigation(assessment), { type: "workspace", target: "learning" });
  assert.deepEqual(getStudentDestinationNavigation(records), { type: "anchor", target: "#student-released-results" });
});

test("the navigation component uses the centralized route resolver", async () => {
  const component = await readFile(new URL("./StudentPortalNavigation.tsx", import.meta.url), "utf8");
  assert.match(component, /getStudentDestinationNavigation\(destination\)/);
  assert.match(component, /onNavigate\(navigation\.target\)/);
  assert.match(component, /href=\{navigation\.target\}/);
});
