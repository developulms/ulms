const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException, ConflictException, ServiceUnavailableException } = require("@nestjs/common");
const { AdmissionsService } = require("../dist/admissions/admissions.service");

function harness({ status = "accepted", membership = true, roles = ["student"], links = [], membershipTouch = 1, programTouch = 1, subjectId = "reviewer-1" } = {}) {
  const calls = { resources: [], identityLinks: [], events: [], permissions: [] };
  const now = new Date();
  const application = {
    _id: "application-1", tenantId: "tenant-1", intakeId: "intake-1", programId: "program-1",
    applicantSubjectId: "applicant-1", applicantName: "Ada Applicant", contactEmail: "ada@example.edu",
    qualificationCode: "DIPLOMA", qualificationScore: 80, eligibilityStatus: "eligible",
    eligibilityReasons: [], status, submittedAt: now, createdAt: now, updatedAt: now
  };
  const program = {
    _id: "program-registry-1", tenantId: "tenant-1", resourceType: "academic_program",
    resourceId: "program-1", displayName: "Computing", status: "active", updatedAt: now
  };
  const studentResources = [];
  const applications = {
    findOne: async filter => filter._id === application._id ? application : null,
    updateOne: async (_filter, update) => {
      Object.assign(application, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    }
  };
  const resources = {
    updateOne: async () => ({ modifiedCount: programTouch }),
    findOne: async filter => {
      if (filter.resourceType === "academic_program") return program;
      if (filter.resourceType === "student") return studentResources.find(item =>
        item.resourceId === filter.resourceId && item.status === "active"
      ) || null;
      return null;
    },
    insertOne: async record => { studentResources.push(record); calls.resources.push(record); }
  };
  const identityLinks = {
    find: filter => ({
      limit() { return this; },
      toArray: async () => links.filter(link => link.subjectId === filter.subjectId && link.status === filter.status)
    }),
    insertOne: async record => { links.push(record); calls.identityLinks.push(record); }
  };
  const memberships = {
    findOne: async filter => membership ? {
      _id: "membership-1", tenantId: "tenant-1", subjectId: filter.subjectId,
      status: "active", roles, permissions: [], updatedAt: now
    } : null,
    updateOne: async () => ({ modifiedCount: membershipTouch })
  };
  const service = new AdmissionsService(
    { withTransaction: async operation => operation({}) },
    { require: () => ({ tenantId: "tenant-1", subjectId }) },
    { assertCurrentAllowed: (_resource, permission) => calls.permissions.push(permission) },
    { append: async event => { calls.events.push(event); return "event-1"; } },
    { forCollection: name => {
      if (name === "admission_applications") return applications;
      if (name === "tenant_resource_registry") return resources;
      if (name === "tenant_student_identity_links") return identityLinks;
      if (name === "tenant_memberships") return memberships;
      throw new Error("Unexpected collection: " + name);
    } }
  );
  return { service, calls, application, links, studentResources };
}

const inputFor = application => ({ expectedUpdatedAt: application.updatedAt.toISOString() });

test("accepted application provisioning creates tenant student record, identity link and transactional outbox event", async () => {
  const { service, calls, application, links, studentResources } = harness();
  const result = await service.provisionAcceptedApplicationStudent(application._id, inputFor(application));
  assert.equal(result.provisioned, true);
  assert.equal(result.alreadyProvisioned, false);
  assert.equal(result.programId, application.programId);
  assert.equal(result.studentDisplayName, application.applicantName);
  assert.equal(studentResources.length, 1);
  assert.equal(studentResources[0].tenantId, "tenant-1");
  assert.equal(studentResources[0].parentResourceType, "academic_program");
  assert.equal(studentResources[0].parentResourceId, "program-1");
  assert.equal(links.length, 1);
  assert.equal(links[0].subjectId, application.applicantSubjectId);
  assert.equal(links[0].studentResourceId, result.studentResourceId);
  assert.equal(links[0].status, "ACTIVE");
  assert.deepEqual(calls.events.map(event => event.eventType), ["admissions.application.student.provisioned"]);
  assert.equal(calls.permissions[0], "admissions.application.provision");
});

test("provisioning rejects non-accepted applications and stale application versions", async () => {
  const submitted = harness({ status: "submitted" });
  await assert.rejects(
    submitted.service.provisionAcceptedApplicationStudent(submitted.application._id, inputFor(submitted.application)),
    ConflictException
  );
  const stale = harness();
  await assert.rejects(
    stale.service.provisionAcceptedApplicationStudent(stale.application._id, { expectedUpdatedAt: new Date(0).toISOString() }),
    ConflictException
  );
  assert.equal(stale.studentResources.length, 0);
});

test("provisioning fails closed until an active student tenant membership exists", async () => {
  const noMembership = harness({ membership: false });
  await assert.rejects(
    noMembership.service.provisionAcceptedApplicationStudent(noMembership.application._id, inputFor(noMembership.application)),
    ForbiddenException
  );
  const wrongRole = harness({ roles: ["applicant"] });
  await assert.rejects(
    wrongRole.service.provisionAcceptedApplicationStudent(wrongRole.application._id, inputFor(wrongRole.application)),
    ForbiddenException
  );
  assert.equal(noMembership.studentResources.length, 0);
  assert.equal(wrongRole.studentResources.length, 0);
});

test("provisioning retry is idempotent when the active identity link already matches the programme", async () => {
  const now = new Date();
  const existingStudent = {
    _id: "student-registry-1", tenantId: "tenant-1", resourceType: "student",
    resourceId: "student-1", displayName: "Ada Applicant", parentResourceType: "academic_program",
    parentResourceId: "program-1", status: "active"
  };
  const link = {
    tenantId: "tenant-1", subjectId: "applicant-1", studentResourceId: "student-1",
    status: "ACTIVE", linkedAt: now, linkedBy: "registrar-1"
  };
  const setup = harness({ links: [link] });
  setup.studentResources.push(existingStudent);
  const result = await setup.service.provisionAcceptedApplicationStudent(
    setup.application._id, inputFor(setup.application)
  );
  assert.equal(result.alreadyProvisioned, true);
  assert.equal(result.studentResourceId, "student-1");
  assert.equal(setup.calls.resources.length, 0);
  assert.equal(setup.calls.identityLinks.length, 0);
  assert.equal(setup.calls.events.length, 0);
});

test("provisioning refuses ambiguous identity links and links to a different programme", async () => {
  const now = new Date();
  const duplicate = {
    tenantId: "tenant-1", subjectId: "applicant-1", studentResourceId: "student-1",
    status: "ACTIVE", linkedAt: now, linkedBy: "registrar-1"
  };
  const ambiguous = harness({ links: [duplicate, { ...duplicate, studentResourceId: "student-2" }] });
  await assert.rejects(
    ambiguous.service.provisionAcceptedApplicationStudent(ambiguous.application._id, inputFor(ambiguous.application)),
    ServiceUnavailableException
  );
  const wrongProgram = harness({ links: [duplicate], studentProgramId: "program-2" });
  wrongProgram.studentResources.push({
    _id: "student-registry-1", tenantId: "tenant-1", resourceType: "student",
    resourceId: "student-1", displayName: "Ada Applicant", parentResourceType: "academic_program",
    parentResourceId: "program-2", status: "active"
  });
  await assert.rejects(
    wrongProgram.service.provisionAcceptedApplicationStudent(wrongProgram.application._id, inputFor(wrongProgram.application)),
    ConflictException
  );
});

test("provisioning aborts if the applicant membership or programme changes concurrently", async () => {
  const membershipRace = harness({ membershipTouch: 0 });
  await assert.rejects(
    membershipRace.service.provisionAcceptedApplicationStudent(
      membershipRace.application._id, inputFor(membershipRace.application)
    ),
    ConflictException
  );
  assert.equal(membershipRace.studentResources.length, 0);
  assert.equal(membershipRace.links.length, 0);

  const programmeRace = harness({ programTouch: 0 });
  await assert.rejects(
    programmeRace.service.provisionAcceptedApplicationStudent(
      programmeRace.application._id, inputFor(programmeRace.application)
    ),
    ConflictException
  );
  assert.equal(programmeRace.studentResources.length, 0);
  assert.equal(programmeRace.links.length, 0);
});
