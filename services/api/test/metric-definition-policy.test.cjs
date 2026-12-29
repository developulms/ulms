const test = require("node:test");
const assert = require("node:assert/strict");
const { createMetricDefinition } = require("../dist/analytics/metric-definition-policy");

const valid = {
  metricId: "course.completion", version: "1.0.0", name: "Course completion rate",
  description: "Share of enrolled learners completing a course within the reporting window.",
  domain: "learning", sourceRef: "learning.course_completions",
  aggregation: "count", timeField: "completedAt", dimensions: ["courseId", "termId"],
  defaultWindowDays: 30, maxWindowDays: 365, freshnessSlaMinutes: 60,
  visibility: "tenant_private", minimumCohortSize: 1, lifecycle: "active"
};

test("creates immutable, versioned and time-bounded metric definitions", () => {
  const metric = createMetricDefinition(valid);
  assert.equal(metric.schemaVersion, 1);
  assert.equal(metric.defaultWindowDays, 30);
  assert.equal(Object.isFrozen(metric), true);
  assert.equal(Object.isFrozen(metric.dimensions), true);
});

test("requires explicit safe metric identifiers, source and semantic version", () => {
  assert.throws(() => createMetricDefinition({ ...valid, metricId: "../other" }), TypeError);
  assert.throws(() => createMetricDefinition({ ...valid, version: "v1" }), TypeError);
  assert.throws(() => createMetricDefinition({ ...valid, sourceRef: "https://attacker.invalid" }), TypeError);
  assert.throws(() => createMetricDefinition({ ...valid, unknown: true }), TypeError);
});

test("validates aggregation/value field combinations and time field", () => {
  assert.throws(() => createMetricDefinition({ ...valid, aggregation: "sum" }), TypeError);
  assert.throws(() => createMetricDefinition({ ...valid, valueField: "amount", aggregation: "count" }), TypeError);
  assert.equal(createMetricDefinition({ ...valid, aggregation: "average", valueField: "fees.total" }).valueField, "fees.total");
  assert.throws(() => createMetricDefinition({ ...valid, timeField: "not a field" }), TypeError);
});

test("rejects sensitive, duplicate and excessive dimensions", () => {
  for (const field of ["email", "studentId", "student_id", "student_number", "learner_id", "staff_id", "employee_id", "person_id", "user_id", "national_id", "national_identifier", "passport_number", "birth_date", "date_of_birth", "profile.name", "credentials.token"]) {
    assert.throws(() => createMetricDefinition({ ...valid, dimensions: [field] }), TypeError);
  }
  assert.throws(() => createMetricDefinition({ ...valid, dimensions: ["courseId", "courseId"] }), TypeError);
  assert.throws(() => createMetricDefinition({ ...valid, dimensions: Array.from({ length: 13 }, (_, i) => "dimension" + i) }), TypeError);
});

test("enforces bounded windows, freshness and platform cohort protection", () => {
  assert.throws(() => createMetricDefinition({ ...valid, defaultWindowDays: 0 }), TypeError);
  assert.throws(() => createMetricDefinition({ ...valid, defaultWindowDays: 60, maxWindowDays: 30 }), TypeError);
  assert.throws(() => createMetricDefinition({ ...valid, maxWindowDays: 3661 }), TypeError);
  assert.throws(() => createMetricDefinition({ ...valid, freshnessSlaMinutes: 0 }), TypeError);
  assert.throws(() => createMetricDefinition({ ...valid, visibility: "platform_aggregate_only", minimumCohortSize: 9 }), TypeError);
  assert.equal(createMetricDefinition({ ...valid, visibility: "platform_aggregate_only", minimumCohortSize: 10 }).minimumCohortSize, 10);
});

test("rejects invalid lifecycle and non-plain payloads", () => {
  assert.throws(() => createMetricDefinition({ ...valid, lifecycle: "published" }), TypeError);
  assert.throws(() => createMetricDefinition(null), TypeError);
  assert.throws(() => createMetricDefinition([]), TypeError);
});

test("rejects accessor-backed and symbol properties without executing getters", () => {
  let invoked = false;
  const accessor = { ...valid };
  Object.defineProperty(accessor, "metricId", {
    enumerable: true,
    get() { invoked = true; throw new Error("getter must not execute"); }
  });
  assert.throws(() => createMetricDefinition(accessor), /accessor-backed/);
  assert.equal(invoked, false);

  const withSymbol = { ...valid, [Symbol("untrusted")]: "value" };
  assert.throws(() => createMetricDefinition(withSymbol), /symbol properties/);
});

test("rejects sparse, accessor-backed, subclassed and extended dimension arrays", () => {
  const sparse = new Array(1);
  assert.throws(() => createMetricDefinition({ ...valid, dimensions: sparse }), /dense native array/);

  const accessor = [];
  Object.defineProperty(accessor, "0", {
    enumerable: true,
    get() { throw new Error("dimension getter must not execute"); }
  });
  accessor.length = 1;
  assert.throws(() => createMetricDefinition({ ...valid, dimensions: accessor }), /indexed data values/);

  const extended = ["courseId"];
  extended.untrusted = "extra";
  assert.throws(() => createMetricDefinition({ ...valid, dimensions: extended }), /dense native array/);

  class DimensionList extends Array {}
  assert.throws(() => createMetricDefinition({ ...valid, dimensions: new DimensionList("courseId") }), /dense native array/);
});

test("rejects sensitive value and time fields, not only sensitive dimensions", () => {
  for (const field of [
    "student.email", "learner.phone", "staff.mobile", "person.name",
    "user.password", "student.national_id", "learner.passport_number",
    "profile.date_of_birth", "credentials.token", "studentEmail", "primaryPhoneNumber",
    "fullName", "userId", "nationalIdentifier", "passportNumber", "contactAddress"
  ]) {
    assert.throws(() => createMetricDefinition({ ...valid, aggregation: "sum", valueField: field }), TypeError);
    assert.throws(() => createMetricDefinition({ ...valid, timeField: field }), TypeError);
  }
  assert.equal(
    createMetricDefinition({ ...valid, aggregation: "sum", valueField: "fees.amount", timeField: "createdAt" }).valueField,
    "fees.amount"
  );
});
