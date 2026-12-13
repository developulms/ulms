import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAdmissionsApplicationInput, normalizeAdmissionsIntakeInput } from "./admissions-input.mjs";

const intake = {
  programId: " program-1 ", code: " 2027-intake-a ", name: " September 2027 ",
  opensAt: "2026-12-01T00:00", closesAt: "2027-01-01T00:00",
  minimumQualificationScore: "60", acceptedQualificationCodes: "diploma, DEGREE, diploma"
};
const application = {
  intakeId: " intake-1 ", applicantName: " Ada Applicant ", contactEmail: "ada@example.edu ",
  qualificationCode: "diploma", qualificationScore: "80"
};

test("normalizes valid intake input and deduplicates qualification codes", () => {
  const value = normalizeAdmissionsIntakeInput(intake);
  assert.equal(value.programId, "program-1");
  assert.equal(value.code, "2027-INTAKE-A");
  assert.equal(value.minimumQualificationScore, 60);
  assert.deepEqual(value.acceptedQualificationCodes, ["DIPLOMA", "DEGREE"]);
  assert.ok(Number.isFinite(Date.parse(value.opensAt)));
  assert.ok(Date.parse(value.closesAt) > Date.parse(value.opensAt));
});

test("rejects malformed intake identifiers, codes, names, dates, scores and qualification lists", () => {
  for (const patch of [
    { programId: "" }, { code: "A" }, { code: "BAD CODE" }, { name: "  " },
    { opensAt: "not-a-date" }, { closesAt: intake.opensAt }, { minimumQualificationScore: "NaN" },
    { minimumQualificationScore: 101 }, { acceptedQualificationCodes: " " },
    { acceptedQualificationCodes: "X" }, { acceptedQualificationCodes: "A".repeat(33) }
  ]) assert.throws(() => normalizeAdmissionsIntakeInput({ ...intake, ...patch }), TypeError);
});

test("normalizes valid applicant input without inventing identity fields", () => {
  const value = normalizeAdmissionsApplicationInput(application);
  assert.deepEqual(value, {
    intakeId: "intake-1", applicantName: "Ada Applicant", contactEmail: "ada@example.edu",
    qualificationCode: "DIPLOMA", qualificationScore: 80
  });
  assert.deepEqual(Object.keys(value).sort(), ["applicantName", "contactEmail", "intakeId", "qualificationCode", "qualificationScore"].sort());
});

test("rejects malformed applicant input before an API mutation can be issued", () => {
  for (const patch of [
    { intakeId: "" }, { applicantName: "A" }, { applicantName: "x".repeat(121) },
    { contactEmail: "not-an-email" }, { qualificationCode: "X" }, { qualificationCode: "BAD CODE" },
    { qualificationScore: "NaN" }, { qualificationScore: -1 }, { qualificationScore: 101 }
  ]) assert.throws(() => normalizeAdmissionsApplicationInput({ ...application, ...patch }), TypeError);
});
