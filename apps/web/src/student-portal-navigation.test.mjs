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
    assert.ok(navigation, destination.view + " must have an explicit student navigation mapping");
    if (navigation.type === "workspace") {
      assert.ok(registeredViews.has(navigation.target),
        destination.view + " points to missing application view " + navigation.target);
    }
  }
});

test("assessment opens the student learning workspace and records anchor targets released results", async () => {
  const assessment = STUDENT_DESTINATIONS.find(item => item.view === "assessment");
  const records = STUDENT_DESTINATIONS.find(item => item.view === "records");
  assert.deepEqual(getStudentDestinationNavigation(assessment), { type: "workspace", target: "learning" });
  assert.deepEqual(getStudentDestinationNavigation(records), { type: "anchor", target: "#student-released-results" });
  const results = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(results, /id="student-released-results"/);
});

test("unknown, malformed and privileged destinations fail closed", () => {
  for (const destination of [null, undefined, [], {}, { view: 42 }, { view: "__proto__" }, { view: "constructor" },
    { view: "mac" }, { view: "macEnvironment" }, { view: "mad" }, { view: "platformOperations" },
    { view: "identityAccess" }, { view: "tenantLifecycle" }, { view: "developer" }, { view: "hosting" }]) {
    assert.equal(getStudentDestinationNavigation(destination), null);
  }
});

test("student route mapping cannot be overridden by untrusted extra destination fields", () => {
  const navigation = getStudentDestinationNavigation({ view: "assessment", target: "mac", readiness: "partial" });
  assert.deepEqual(navigation, { type: "workspace", target: "learning" });
});

test("the navigation component handles unresolved routes without rendering a clickable fallback", async () => {
  const component = await readFile(new URL("./StudentPortalNavigation.tsx", import.meta.url), "utf8");
  assert.match(component, /if \(!navigation\) return null;/);
  assert.match(component, /getStudentDestinationNavigation\(destination\)/);
  assert.match(component, /onNavigate\(navigation\.target\)/);
  assert.match(component, /href=\{navigation\.target\}/);
});
