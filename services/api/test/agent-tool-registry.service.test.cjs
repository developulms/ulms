const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AgentToolRegistryService } = require("../dist/agent/agent-tool-registry.service");

function fixture() {
  const tenantContext = new TenantContextService();
  const calls = [];
  const events = [];
  const courses = {
    async listCourses(status, limit) {
      calls.push({ status, limit });
      return {
        limit,
        items: [{
          _id: "course-1",
          tenantId: "tenant-a",
          code: "CS101",
          title: "Introduction to Computing",
          credits: 3,
          status: "active",
          departmentId: "department-a",
          createdBy: "staff-a",
          updatedAt: new Date("2026-12-17T10:00:00.000Z")
        }]
      };
    },
    async listOfferings(status, limit) {
      calls.push({ offeringStatus: status, offeringLimit: limit });
      return { limit, items: [{
        _id: "offering-1", code: "CS101-T1", title: "Computing — Term One",
        courseId: "course-1", academicTermId: "calendar-1:T1", organizationId: "department-a",
        status: "active", maxEnrollment: 80, updatedAt: new Date("2026-12-17T11:00:00.000Z")
      }] };
    }
  };
  const curricula = { async list(programId) {
    calls.push({ curriculumProgramId: programId });
    return { programId, items: [{
      _id: "curriculum-1", programId, version: 3, title: "Bachelor of Computing",
      description: "Versioned undergraduate curriculum", effectiveFrom: "2026-01-01",
      effectiveTo: null, requirements: [{ courseId: "CS101" }, { courseId: "CS102" }],
      status: "published", createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-12-01T00:00:00.000Z"), publishedAt: new Date("2026-01-02T00:00:00.000Z"),
      createdBy: "registrar-secret", updatedBy: "staff-secret", publishedBy: "approver-secret"
    }] };
  } };
  const calendars = { async list(limit) { return [{ _id: "calendar-1", academicYearCode: "2026", name: "Academic Year 2026", timezone: "Africa/Kampala", startDate: new Date("2026-01-01T00:00:00.000Z"), endDate: new Date("2026-12-31T23:59:59.000Z"), status: "published", terms: [{ code: "T1", name: "Term One", startDate: new Date("2026-01-01T00:00:00.000Z"), endDate: new Date("2026-04-30T23:59:59.000Z"), status: "completed" }] }].slice(0, limit); } };
  const organizations = { async listChildren(parentId, status, limit) {
    calls.push({ parentId, organizationStatus: status, organizationLimit: limit });
    return [{ _id: "org-1", code: "CAMP", name: "Main Campus", type: "campus", parentId: null,
      ancestorIds: [], depth: 0, status: "active", updatedAt: new Date("2026-12-17T12:00:00.000Z") }].slice(0, limit);
  } };
  const gradebook = { async listAssessments(courseOfferingId) {
    calls.push({ assessmentOfferingId: courseOfferingId });
    return { limit: 100, items: [{ _id: "assessment-1", courseOfferingId, name: "Final Examination",
      description: "End of term assessment", maxScore: 100, weightPercentage: 60, status: "published",
      dueAt: new Date("2026-12-20T12:00:00.000Z"), createdAt: new Date("2026-11-01T00:00:00.000Z"),
      updatedAt: new Date("2026-12-01T00:00:00.000Z"), createdBy: "staff-secret", scoreWriteGuardRevision: 4 }] };
  } };
  const enrollments = { async list(input) { calls.push({ programmeRegistryInput: input }); return { items: [{ resourceId: "program-1", displayName: "Bachelor of Computing", status: "active", updatedAt: new Date("2026-12-20T12:00:00.000Z") }] }; }, async listMyEnrollments() {
    calls.push({ selfEnrollments: true });
    return { limit: 100, items: [{ resourceId: "enrollment-1", displayName: "CS101-T1", parentResourceType: "course_offering", parentResourceId: "offering-1", status: "active", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z", createdBy: "staff-secret" }] };
  } };
  const admissions = { async listIntakes(input) {
    calls.push({ admissionsInput: input });
    return { limit: input.limit, items: [{
      _id: "intake-1", programId: "program-1", code: "2027-UG", name: "2027 Undergraduate Intake",
      opensAt: "2026-12-01T00:00:00.000Z", closesAt: "2027-03-01T00:00:00.000Z",
      minimumQualificationScore: 50, acceptedQualificationCodes: ["UACE", "IB"],
      status: "open", updatedAt: "2026-11-20T00:00:00.000Z", createdBy: "admissions-secret"
    }] };
  } };
  const learning = {
    async listMyAssignments() {
      calls.push({ selfAssignments: true });
      return { limit: 200, items: [{ _id: "assignment-1", courseOfferingId: "offering-1",
        title: "Final project", instructions: "x".repeat(2500), dueAt: "2026-12-20T00:00:00.000Z",
        status: "published", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z",
        submission: { _id: "submission-1", responseText: "y".repeat(4500), status: "submitted", attempt: 2,
          feedback: "z".repeat(1200), reviewedAt: null, updatedAt: "2026-12-03T00:00:00.000Z" } }] };
    },
    async listSubmissions(assignmentId) {
      calls.push({ learningSubmissionsAssignmentId: assignmentId });
      return { limit: 200, items: [{ _id: "submission-review-1", assignmentId, courseOfferingId: "offering-1",
        responseText: "r".repeat(4500), status: "submitted", attempt: 2,
        feedback: "f".repeat(1200), reviewedAt: null,
        createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z",
        studentResourceId: "student-secret", studentSubjectId: "subject-secret", reviewedBy: "reviewer-secret" }] };
    },
    async listAssignments(courseOfferingId) {
    calls.push({ learningOfferingId: courseOfferingId });
    return { limit: 100, items: [{
      _id: "assignment-1", courseOfferingId, title: "Arrays and Algorithms",
      instructions: " ".repeat(1300) + "END-OF-INSTRUCTIONS",
      dueAt: "2026-12-28T12:00:00.000Z", status: "published",
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-15T00:00:00.000Z"), createdBy: "lecturer-secret"
    }] };
  } };
  const library = { async list(input) { calls.push({ libraryInput: input }); return { limit: Number(input.limit), items: [{ _id: "library-record-1", tenantId: "tenant-a", accessionNumber: "LIB-001", title: "Research Methods", creators: ["A. Scholar"], materialType: "book", isbn: "9780306406157", subjects: ["methodology"], publicationYear: 2024, status: "active", updatedAt: new Date("2026-12-20T12:00:00.000Z"), createdBy: "librarian-secret" }] }; } };
  const mongo = { async withTransaction(operation) { return operation({}); } };
  const outbox = { async append(event) { events.push(event); } };
  return {
    service: new AgentToolRegistryService(courses, curricula, calendars, organizations, gradebook, admissions, enrollments, learning, library, tenantContext, mongo, outbox),
    tenantContext, calls, events
  };
}

test("agent tool registry exposes explicitly registered read-only academic tools", () => {
  const f = fixture();
  const tools = f.service.listTools();
  assert.equal(tools.length, 14);
  assert.equal(tools[0].id, "academic.courses.list");
  assert.equal(tools[0].sideEffect, false);
  assert.equal(tools[0].inputSchema.additionalProperties, false);
});

test("agent tool registry exposes draft assignment creation only as an independently approved side effect", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "learning.assignment.create_draft");
  assert.ok(tool);
  assert.equal(tool.sideEffect, true);
  assert.equal(tool.requiresApproval, true);
  assert.deepEqual(tool.inputSchema.required, ["courseOfferingId", "title", "instructions"]);
  assert.equal(f.service.isApprovalRequired("learning.assignment.create_draft"), true);
  assert.equal(f.service.isApprovalRequired("learning.assignments.list"), false);
  await assert.rejects(
    f.service.execute("learning.assignment.create_draft", {
      courseOfferingId: "offering-1", title: "Draft", instructions: "Instructions"
    }),
    /must be requested, independently approved and executed through the approval workflow/
  );
  assert.equal(f.events.length, 0);
});

test("academic programme discovery reads only active tenant programme registrations", async () => {
  const f = fixture();
  const definition = f.service.listTools().find(candidate => candidate.id === "academic.programmes.list");
  assert.ok(definition);
  assert.equal(definition.sideEffect, false);
  assert.equal(definition.requiresApproval, false);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "staff-a" }, () => f.service.execute("academic.programmes.list", { limit: 20 }));
  assert.deepEqual(f.calls[0], { programmeRegistryInput: { resourceType: "academic_program", status: "active", limit: 20 } });
  assert.deepEqual(result.items[0], { id: "program-1", name: "Bachelor of Computing", status: "active", updatedAt: "2026-12-20T12:00:00.000Z" });
  assert.equal(f.events[0].payload.toolId, "academic.programmes.list");
  assert.equal(f.events[0].payload.tenantId, "tenant-a");
  await assert.rejects(f.service.execute("academic.programmes.list", { tenantId: "tenant-b" }), /unsupported/);
  await assert.rejects(f.service.execute("academic.programmes.list", { limit: 101 }), /between 1 and 100/);
});

test("academic course tool validates input and delegates to the domain authorization boundary", async () => {
  const f = fixture();
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "staff-a" }, () =>
    f.service.execute("academic.courses.list", { status: "active", limit: 25 })
  );
  assert.deepEqual(f.calls, [{ status: "active", limit: 25 }]);
  assert.deepEqual(result.items[0], {
    id: "course-1",
    code: "CS101",
    title: "Introduction to Computing",
    credits: 3,
    status: "active",
    departmentId: "department-a",
    updatedAt: "2026-12-17T10:00:00.000Z"
  });
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  assert.equal(f.events[0].eventType, "agent.tool.executed");
  assert.equal(f.events[0].payload.tenantId, "tenant-a");
  assert.equal(f.events[0].payload.actorSubjectId, "staff-a");
  assert.equal(f.events[0].payload.resultCount, 1);
});

test("academic course tool rejects unknown tools, extra properties and invalid bounds", async () => {
  const f = fixture();
  await assert.rejects(f.service.execute("academic.grades.release", {}), /not registered/);
  await assert.rejects(f.service.execute("academic.courses.list", { status: "active", tenantId: "tenant-b" }), /unsupported/);
  await assert.rejects(f.service.execute("academic.courses.list", { status: "deleted" }), /status filter/);
  await assert.rejects(f.service.execute("academic.courses.list", { limit: 101 }), /between 1 and 100/);
  assert.equal(f.calls.length, 0);
  assert.equal(f.events.length, 0);
});


test("agent tool registry exposes tenant-authorized academic calendar schedules as a read-only tool", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "academic.calendars.list");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  assert.deepEqual(tool.inputSchema.properties.limit, { type: "integer", minimum: 1, maximum: 100, default: 25 });
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "staff-a" }, () =>
    f.service.execute("academic.calendars.list", { limit: 10 })
  );
  assert.equal(result.items[0].academicYearCode, "2026");
  assert.equal(result.items[0].terms[0].code, "T1");
  assert.equal("tenantId" in result.items[0], false);
  assert.equal(f.events.at(-1).eventType, "agent.tool.executed");
  assert.equal(f.events.at(-1).payload.toolId, "academic.calendars.list");
  assert.equal(f.events.at(-1).payload.tenantId, "tenant-a");
  await assert.rejects(f.service.execute("academic.calendars.list", { tenantId: "tenant-b" }), /unsupported/);
  await assert.rejects(f.service.execute("academic.calendars.list", { limit: 101 }), /between 1 and 100/);
});


test("agent tool registry exposes bounded, read-only academic course offerings", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "academic.course-offerings.list");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "staff-a" }, () =>
    f.service.execute("academic.course-offerings.list", { status: "active", limit: 20 })
  );
  assert.deepEqual(f.calls.at(-1), { offeringStatus: "active", offeringLimit: 20 });
  assert.deepEqual(result.items[0], {
    id: "offering-1", code: "CS101-T1", title: "Computing — Term One",
    courseId: "course-1", academicTermId: "calendar-1:T1", organizationId: "department-a",
    status: "active", maxEnrollment: 80, updatedAt: "2026-12-17T11:00:00.000Z"
  });
  assert.equal("tenantId" in result.items[0], false);
  assert.equal(f.events.at(-1).payload.toolId, "academic.course-offerings.list");
  await assert.rejects(f.service.execute("academic.course-offerings.list", { tenantId: "tenant-b" }), /unsupported/);
  await assert.rejects(f.service.execute("academic.course-offerings.list", { status: "unknown" }), /status filter/);
  await assert.rejects(f.service.execute("academic.course-offerings.list", { limit: 101 }), /between 1 and 100/);
});


test("agent tool registry exposes bounded academic organization hierarchy reads", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "academic.organizations.list");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "staff-a" }, () =>
    f.service.execute("academic.organizations.list", { status: "active", limit: 15 })
  );
  assert.deepEqual(f.calls.at(-1), { parentId: undefined, organizationStatus: "active", organizationLimit: 15 });
  assert.deepEqual(result.items[0], {
    id: "org-1", code: "CAMP", name: "Main Campus", type: "campus", parentId: null,
    ancestorIds: [], depth: 0, status: "active", updatedAt: "2026-12-17T12:00:00.000Z"
  });
  assert.equal("tenantId" in result.items[0], false);
  assert.equal(f.events.at(-1).payload.toolId, "academic.organizations.list");
  await assert.rejects(f.service.execute("academic.organizations.list", { tenantId: "tenant-b" }), /unsupported/);
  await assert.rejects(f.service.execute("academic.organizations.list", { parentId: "" }), /parent identifier/);
  await assert.rejects(f.service.execute("academic.organizations.list", { status: "deleted" }), /status is invalid/);
  await assert.rejects(f.service.execute("academic.organizations.list", { limit: 101 }), /between 1 and 100/);
});


test("agent tool registry exposes field-minimized gradebook assessment reads through the domain service", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "academic.gradebook.assessments.list");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  assert.deepEqual(tool.inputSchema.required, ["courseOfferingId"]);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "staff-a" }, () =>
    f.service.execute("academic.gradebook.assessments.list", { courseOfferingId: "offering-1" })
  );
  assert.deepEqual(f.calls.at(-1), { assessmentOfferingId: "offering-1" });
  assert.deepEqual(result.items[0], {
    assessmentId: "assessment-1", name: "Final Examination",
    maxScore: 100, weightPercentage: 60, status: "published",
    dueAt: "2026-12-20T12:00:00.000Z", createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z"
  });
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  assert.equal("scoreWriteGuardRevision" in result.items[0], false);
  assert.equal(f.events.at(-1).payload.toolId, "academic.gradebook.assessments.list");
  await assert.rejects(f.service.execute("academic.gradebook.assessments.list", {}), /course offering identifier/);
  await assert.rejects(f.service.execute("academic.gradebook.assessments.list", { courseOfferingId: "offering-1", tenantId: "tenant-b" }), /unsupported/);
  await assert.rejects(f.service.execute("academic.gradebook.assessments.list", { courseOfferingId: "offering-1", limit: 26 }), /between 1 and 25/);
});


test("agent tool registry delegates bounded admissions intake reads through the tenant-authorized domain service", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "admissions.intakes.list");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  assert.equal(tool.inputSchema.additionalProperties, false);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "admissions-reviewer" }, () =>
    f.service.execute("admissions.intakes.list", { programId: "program-1", status: "open", limit: 10 })
  );
  assert.deepEqual(f.calls.at(-1), { admissionsInput: { programId: "program-1", status: "open", limit: 10 } });
  assert.deepEqual(result.items[0], {
    id: "intake-1", programId: "program-1", code: "2027-UG", name: "2027 Undergraduate Intake",
    opensAt: "2026-12-01T00:00:00.000Z", closesAt: "2027-03-01T00:00:00.000Z",
    minimumQualificationScore: 50, acceptedQualificationCodes: ["UACE", "IB"],
    status: "open", updatedAt: "2026-11-20T00:00:00.000Z"
  });
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  assert.equal(f.events.at(-1).payload.toolId, "admissions.intakes.list");
  await assert.rejects(f.service.execute("admissions.intakes.list", { programId: "../tenant-b" }), /programme identifier/);
  await assert.rejects(f.service.execute("admissions.intakes.list", { status: "pending" }), /status filter/);
  await assert.rejects(f.service.execute("admissions.intakes.list", { limit: 51 }), /between 1 and 50/);
  await assert.rejects(f.service.execute("admissions.intakes.list", { tenantId: "tenant-b" }), /unsupported/);
});


test("agent tool registry delegates self-enrollment reads to the authenticated student domain service", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "academic.enrollments.mine.list");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  assert.equal(tool.inputSchema.additionalProperties, false);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "student-a" }, () =>
    f.service.execute("academic.enrollments.mine.list", {})
  );
  assert.deepEqual(f.calls.at(-1), { selfEnrollments: true });
  assert.deepEqual(result.items[0], {
    resourceId: "enrollment-1", displayName: "CS101-T1",
    parentResourceType: "course_offering", parentResourceId: "offering-1",
    status: "active", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z"
  });
  assert.equal("createdBy" in result.items[0], false);
  await assert.rejects(f.service.execute("academic.enrollments.mine.list", { studentId: "student-b" }), /does not accept/);
});


test("agent tool registry exposes bounded learning assignment reads through the domain service", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "learning.assignments.list");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  assert.deepEqual(tool.inputSchema.required, ["courseOfferingId"]);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "lecturer-a" }, () =>
    f.service.execute("learning.assignments.list", { courseOfferingId: "offering-1", limit: 3 })
  );
  assert.deepEqual(f.calls.at(-1), { learningOfferingId: "offering-1" });
  assert.equal(result.items[0].id, "assignment-1");
  assert.equal(result.items[0].title, "Arrays and Algorithms");
  assert.equal(result.items[0].instructions.length, 800);
  assert.equal(result.items[0].dueAt, "2026-12-28T12:00:00.000Z");
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  assert.equal(f.events.at(-1).payload.toolId, "learning.assignments.list");
  await assert.rejects(f.service.execute("learning.assignments.list", {}), /course offering identifier/);
  await assert.rejects(f.service.execute("learning.assignments.list", { courseOfferingId: "offering-1", tenantId: "tenant-b" }), /unsupported/);
  await assert.rejects(f.service.execute("learning.assignments.list", { courseOfferingId: "offering-1", limit: 6 }), /between 1 and 5/);
});

test("agent tool registry delegates self-assignment reads and bounds model-visible content", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "learning.assignments.mine.list");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "student-a" }, () =>
    f.service.execute("learning.assignments.mine.list", {})
  );
  assert.deepEqual(f.calls.at(-1), { selfAssignments: true });
  assert.equal(f.events.at(-1).eventType, "agent.tool.executed");
  assert.equal(f.events.at(-1).payload.toolId, "learning.assignments.mine.list");
  assert.equal(f.events.at(-1).payload.sideEffect, false);
  assert.equal(result.items[0].instructions.length, 800);
  assert.equal(result.items[0].submission.responseText.length, 1200);
  assert.equal(result.items[0].submission.feedback.length, 400);
  assert.equal(result.limit, 5);
  await assert.rejects(f.service.execute("learning.assignments.mine.list", { studentId: "student-b" }), /does not accept/);
});


test("agent tool registry delegates creator-owned submission review reads and bounds student content", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "learning.submissions.list");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "lecturer-a" }, () =>
    f.service.execute("learning.submissions.list", { assignmentId: "assignment-1" })
  );
  assert.deepEqual(f.calls.at(-1), { learningSubmissionsAssignmentId: "assignment-1" });
  assert.equal(result.items[0].responseText.length, 2000);
  assert.equal(result.items[0].feedback.length, 500);
  assert.equal("studentResourceId" in result.items[0], false);
  assert.equal("studentSubjectId" in result.items[0], false);
  assert.equal("reviewedBy" in result.items[0], false);
  assert.equal(f.events.at(-1).payload.toolId, "learning.submissions.list");
  assert.equal(result.limit, 10);
  await assert.rejects(f.service.execute("learning.submissions.list", {}), /assignment identifier/);
  await assert.rejects(f.service.execute("learning.submissions.list", { assignmentId: "assignment-1", tenantId: "tenant-b" }), /unsupported/);
});


test("academic curriculum tool delegates to the domain service and returns bounded summaries only", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "academic.curricula.list");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  assert.deepEqual(tool.inputSchema.required, ["programId"]);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "registrar-a" }, () =>
    f.service.execute("academic.curricula.list", { programId: "program-1", limit: 10 })
  );
  assert.deepEqual(f.calls[0], { curriculumProgramId: "program-1" });
  assert.deepEqual(result.items[0], {
    id: "curriculum-1", programId: "program-1", version: 3, title: "Bachelor of Computing",
    description: "Versioned undergraduate curriculum", effectiveFrom: "2026-01-01",
    effectiveTo: null, requirementCount: 2, status: "published",
    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z",
    publishedAt: "2026-01-02T00:00:00.000Z"
  });
  assert.equal("requirements" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  assert.equal("updatedBy" in result.items[0], false);
  assert.equal(f.events.at(-1).payload.toolId, "academic.curricula.list");
  await assert.rejects(f.service.execute("academic.curricula.list", { programId: "../tenant-b" }), /programme identifier/);
  await assert.rejects(f.service.execute("academic.curricula.list", { programId: "program-1", limit: 51 }), /between 1 and 50/);
  await assert.rejects(f.service.execute("academic.curricula.list", { programId: "program-1", tenantId: "tenant-b" }), /unsupported/);
});


test("agent tool registry exposes tenant-authorized, field-minimized institutional library discovery", async () => {
  const f = fixture();
  const tool = f.service.listTools().find(candidate => candidate.id === "library.catalog.search");
  assert.ok(tool);
  assert.equal(tool.sideEffect, false);
  assert.equal(tool.requiresApproval, false);
  assert.equal(tool.inputSchema.additionalProperties, false);
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "researcher-a" }, () =>
    f.service.execute("library.catalog.search", { query: "research methods", materialType: "book", limit: 10 })
  );
  assert.deepEqual(f.calls.at(-1), { libraryInput: { query: "research methods", materialType: "book", limit: "10" } });
  assert.deepEqual(result.items[0], {
    id: "library-record-1", accessionNumber: "LIB-001", title: "Research Methods",
    creators: ["A. Scholar"], materialType: "book", isbn: "9780306406157",
    subjects: ["methodology"], publicationYear: 2024, status: "active",
    updatedAt: "2026-12-20T12:00:00.000Z"
  });
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  assert.equal(f.events.at(-1).payload.toolId, "library.catalog.search");
  assert.equal(f.events.at(-1).payload.tenantId, "tenant-a");
  await assert.rejects(f.service.execute("library.catalog.search", { query: " " }), /search query/);
  await assert.rejects(f.service.execute("library.catalog.search", { materialType: "unknown" }), /material type/);
  await assert.rejects(f.service.execute("library.catalog.search", { limit: 51 }), /between 1 and 50/);
  await assert.rejects(f.service.execute("library.catalog.search", { tenantId: "tenant-b" }), /unsupported/);
});
