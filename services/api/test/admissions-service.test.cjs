const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException } = require("@nestjs/common");
const { AdmissionsService } = require("../dist/admissions/admissions.service");

function harness({ intakeStatus = "open", minimumQualificationScore = 60, acceptedQualificationCodes = ["DIPLOMA"], applicantSubjectId = "applicant-1", subjectId = "registrar-1" } = {}) {
  const calls = { inserts: [], updates: [], events: [], queries: [] };
  const now = new Date();
  const intake = {
    _id: "intake-1", tenantId: "tenant-1", programId: "program-1", code: "2027-A",
    name: "September intake", opensAt: new Date(now.getTime() - 86400000),
    closesAt: new Date(now.getTime() + 86400000), minimumQualificationScore,
    acceptedQualificationCodes, status: intakeStatus, createdBy: "registrar-1",
    updatedBy: "registrar-1", createdAt: now, updatedAt: now
  };
  const application = {
    _id: "application-1", tenantId: "tenant-1", intakeId: "intake-1", programId: "program-1",
    applicantSubjectId, applicantName: "Ada Applicant", contactEmail: "ada@example.edu",
    qualificationCode: "DIPLOMA", qualificationScore: 80, eligibilityStatus: "eligible",
    eligibilityReasons: [], status: "submitted", submittedAt: now, createdAt: now, updatedAt: now
  };
  const intakes = {
    findOne: async filter => {
      calls.queries.push(filter);
      if (filter.code) return null;
      return filter.status ? (intake.status === filter.status ? intake : null) : intake;
    },
    insertOne: async (record) => { calls.inserts.push(record); },
    find: () => ({ sort() { return this; }, limit() { return this; }, toArray: async () => [intake] }),
    updateOne: async (filter, update) => { calls.updates.push({ filter, update }); Object.assign(intake, update.$set); return { modifiedCount: 1 }; }
  };
  const applications = {
    findOne: async filter => {
      calls.queries.push(filter);
      if (filter.applicantSubjectId && filter.applicantSubjectId !== application.applicantSubjectId) return null;
      if (filter._id && filter._id !== application._id) return null;
      return application;
    },
    insertOne: async record => { calls.inserts.push(record); Object.assign(application, record); },
    updateOne: async (filter, update) => { calls.updates.push({ filter, update }); Object.assign(application, update.$set); return { modifiedCount: 1 }; },
    find: () => ({ sort() { return this; }, limit() { return this; }, toArray: async () => [application] })
  };
  const programs = { findOne: async () => ({ _id: "program-registry-1", tenantId: "tenant-1", resourceType: "academic_program", resourceId: "program-1", status: "active" }) };
  const service = new AdmissionsService(
    { withTransaction: async operation => operation({}) },
    { require: () => ({ tenantId: "tenant-1", subjectId }) },
    { assertCurrentAllowed: () => undefined },
    { append: async event => { calls.events.push(event); return "event-1"; } },
    { forCollection: name => name === "admissions_intakes" ? intakes : name === "admission_applications" ? applications : programs }
  );
  return { service, calls, intake, application };
}

test("creates a draft intake only for an active tenant programme and writes an outbox event", async () => {
  const { service, calls } = harness();
  const result = await service.createIntake({
    programId: "program-1", code: "2027-B", name: "January 2027 intake",
    opensAt: new Date(Date.now() - 1000).toISOString(),
    closesAt: new Date(Date.now() + 86400000).toISOString(),
    minimumQualificationScore: 55, acceptedQualificationCodes: ["DIPLOMA"]
  });
  assert.equal(result.status, "draft");
  assert.equal(result.programId, "program-1");
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.events[0].eventType, "admissions.intake.created");
});

test("submission evaluates configured eligibility and never trusts a client applicant subject", async () => {
  const { service, calls } = harness();
  const result = await service.submitApplication({
    intakeId: "intake-1", applicantName: "Ada Applicant", contactEmail: "ada@example.edu",
    qualificationCode: "DIPLOMA", qualificationScore: 80, applicantSubjectId: "attacker-subject"
  });
  assert.equal(result.eligibilityStatus, "eligible");
  assert.equal(calls.inserts[0].applicantSubjectId, "registrar-1");
  assert.equal(Object.hasOwn(result, "applicantSubjectId"), false);
  assert.equal(calls.events[0].eventType, "admissions.application.submitted");
});

test("ineligible applicants cannot be accepted by reviewers", async () => {
  const { service, application } = harness({ minimumQualificationScore: 90 });
  application.qualificationScore = 40;
  application.eligibilityStatus = "ineligible";
  application.eligibilityReasons = ["The qualification score is below the intake minimum."];
  application.status = "under_review";
  await assert.rejects(service.decideApplication("application-1", {
    expectedUpdatedAt: application.updatedAt.toISOString(), decision: "accepted", reason: "Admission review complete."
  }), /ineligible application cannot be accepted/);
});

test("review and decision transitions require reviewer separation and emit provenance", async () => {
  const { service, calls, application } = harness();
  const review = await service.startReview("application-1", { expectedUpdatedAt: application.updatedAt.toISOString() });
  assert.equal(review.status, "under_review");
  const decision = await service.decideApplication("application-1", {
    expectedUpdatedAt: review.updatedAt, decision: "accepted", reason: "Eligibility and records verified."
  });
  assert.equal(decision.status, "accepted");
  assert.equal(decision.decisionReason, "Eligibility and records verified.");
  assert.deepEqual(calls.events.map(event => event.eventType), [
    "admissions.application.review.started", "admissions.application.decision.recorded"
  ]);
});

test("an applicant cannot review their own application", async () => {
  const { service } = harness({ applicantSubjectId: "registrar-1" });
  await assert.rejects(service.startReview("application-1", {
    expectedUpdatedAt: new Date().toISOString()
  }), ForbiddenException);
});


test("applicant withdrawal requires and records the applicant-supplied reason", async () => {
  const { service, calls, application } = harness({ applicantSubjectId: "applicant-1", subjectId: "applicant-1" });
  const reason = "I have accepted another university offer.";
  const result = await service.withdrawApplication("application-1", { expectedUpdatedAt: application.updatedAt.toISOString(), reason });
  assert.equal(result.status, "withdrawn");
  assert.equal(result.withdrawalReason, reason);
  assert.equal(calls.events.at(-1).eventType, "admissions.application.withdrawn");
  assert.equal(calls.events.at(-1).payload.reason, reason);
});
