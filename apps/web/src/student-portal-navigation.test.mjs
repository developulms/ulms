import test from "node:test";
import assert from "node:assert/strict";
import { STUDENT_DESTINATIONS } from "./student-portal-navigation.mjs";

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
