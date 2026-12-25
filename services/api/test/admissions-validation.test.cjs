const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validateAdmissionDecision, validateApplicationLifecycle, validateApplicationWithdrawal, validateCreateAdmissionsIntake,
  validateIntakeLifecycle, validateSubmitAdmissionApplication
} = require("../dist/admissions/admissions.validation");

const validIntake = {
  programId: "program-1", code: "2027-INTAKE-A", name: "September 2027 admissions",
  opensAt: "2026-12-01T00:00:00.000Z", closesAt: "2027-01-01T00:00:00.000Z",
  minimumQualificationScore: 60, acceptedQualificationCodes: ["DIPLOMA", "DEGREE"]
};
const validApplication = {
  intakeId: "intake-1", applicantName: "Ada Applicant", contactEmail: "ada@example.edu",
  qualificationCode: "DIPLOMA", qualificationScore: 80
};

test("admissions intake validation enforces programme, window and explicit eligibility rules", () => {
  assert.doesNotThrow(() => validateCreateAdmissionsIntake(validIntake));
  assert.throws(() => validateCreateAdmissionsIntake({ ...validIntake, closesAt: validIntake.opensAt }), /closing timestamp/);
  assert.throws(() => validateCreateAdmissionsIntake({ ...validIntake, minimumQualificationScore: 101 }), /score/);
  assert.throws(() => validateCreateAdmissionsIntake({ ...validIntake, acceptedQualificationCodes: ["DIPLOMA", "DIPLOMA"] }), /unique/);
});

test("application submission validates applicant and qualification data", () => {
  assert.doesNotThrow(() => validateSubmitAdmissionApplication(validApplication));
  assert.throws(() => validateSubmitAdmissionApplication({ ...validApplication, contactEmail: "not-an-email" }), /email/);
  assert.throws(() => validateSubmitAdmissionApplication({ ...validApplication, qualificationScore: Infinity }), /score/);
  assert.throws(() => validateSubmitAdmissionApplication({ ...validApplication, qualificationCode: "bad code" }), /qualification code/);
});

test("review and decision transitions require optimistic version and reasoned decisions", () => {
  const expectedUpdatedAt = "2026-12-12T10:00:00.000Z";
  assert.doesNotThrow(() => validateIntakeLifecycle({ expectedUpdatedAt }));
  assert.doesNotThrow(() => validateApplicationLifecycle({ expectedUpdatedAt, reason: "Applicant request." }));
  assert.doesNotThrow(() => validateAdmissionDecision({ expectedUpdatedAt, decision: "accepted", reason: "Eligibility verified." }));
  assert.throws(() => validateAdmissionDecision({ expectedUpdatedAt, decision: "accepted", reason: "ok" }), /5–500/);
  assert.throws(() => validateApplicationLifecycle({ expectedUpdatedAt: "not-a-date" }), /timestamp/);
  assert.doesNotThrow(() => validateApplicationWithdrawal({ expectedUpdatedAt, reason: "I accepted another university offer." }));
  assert.throws(() => validateApplicationWithdrawal({ expectedUpdatedAt, reason: "No." }), /5–500/);
  assert.throws(() => validateApplicationWithdrawal({ expectedUpdatedAt }), /5–500/);
});

test("admissions validators snapshot plain inputs and reject hostile properties", () => {
  const hostile = new Proxy(validApplication, { ownKeys() { throw new Error("reflection trap"); } });
  assert.throws(() => validateSubmitAdmissionApplication(hostile), /safely readable/);
  const accessor = { ...validApplication };
  Object.defineProperty(accessor, "contactEmail", { enumerable: true, get() { throw new Error("getter executed"); } });
  assert.throws(() => validateSubmitAdmissionApplication(accessor), /accessors/);
  const hidden = { ...validApplication };
  Object.defineProperty(hidden, "contactEmail", { value: "ada@example.edu", enumerable: false });
  assert.throws(() => validateSubmitAdmissionApplication(hidden), /hidden properties/);
  assert.throws(() => validateSubmitAdmissionApplication({ ...validApplication, unexpected: true }), /unsupported fields/);
  assert.throws(() => validateSubmitAdmissionApplication({ ...validApplication, [Symbol("unexpected")]: true }), /unsupported fields/);
});

test("admissions qualification-code lists must be dense safe arrays", () => {
  const sparse = [];
  sparse.length = 2;
  sparse[1] = "DEGREE";
  assert.throws(() => validateCreateAdmissionsIntake({ ...validIntake, acceptedQualificationCodes: sparse }), /dense array/);
  const hostile = new Proxy(["DIPLOMA"], { ownKeys() { throw new Error("array reflection trap"); } });
  assert.throws(() => validateCreateAdmissionsIntake({ ...validIntake, acceptedQualificationCodes: hostile }), /safely readable/);
});
