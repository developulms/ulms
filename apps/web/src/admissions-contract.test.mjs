import test from "node:test";
import assert from "node:assert/strict";
import { isAdmissionApplication } from "./admissions-contract.mjs";

const now = "2026-12-19T00:00:00.000Z";
const acceptedApplication = {
  _id: "application-1",
  intakeId: "intake-1",
  programId: "program-1",
  applicantName: "Ada Applicant",
  contactEmail: "ada@example.edu",
  qualificationCode: "DIPLOMA",
  qualificationScore: 82,
  eligibilityStatus: "eligible",
  eligibilityReasons: [],
  status: "accepted",
  submittedAt: now,
  updatedAt: now,
  decidedAt: now,
  decisionReason: "Eligibility requirements verified."
};

test("admissions application contract accepts persisted student hand-off state", () => {
  assert.equal(isAdmissionApplication(acceptedApplication), true);
  assert.equal(isAdmissionApplication({ ...acceptedApplication, studentProvisioned: true }), true);
  assert.equal(isAdmissionApplication({ ...acceptedApplication, studentProvisioned: false }), true);
  assert.equal(isAdmissionApplication({ ...acceptedApplication, studentProvisioned: "yes" }), false);
});
