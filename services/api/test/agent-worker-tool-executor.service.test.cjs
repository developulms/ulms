const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { AgentWorkerIdentityService } = require("../dist/agent/agent-worker-identity.service");
const { AgentWorkerToolExecutorService } = require("../dist/agent/agent-worker-tool-executor.service");

function fixture({ permissions = ["academic.course.read"], membership = true, roles = ["lecturer"], studentLinks = [], assignmentOwner = "user-a" } = {}) {
  const queries = [];
  const audits = [];
  const collections = {
    tenant_memberships: {
      async findOne(filter) {
        queries.push({ collection: "tenant_memberships", filter });
        return membership ? {
          subjectId: filter.subjectId,
          tenantId: filter.tenantId,
          status: "active",
          roles,
          permissions
        } : null;
      }
    },
    tenant_student_identity_links: {
      find(filter, options) {
        queries.push({ collection: "tenant_student_identity_links", filter, options });
        return { limit() { return this; }, async toArray() { return studentLinks; } };
      }
    },
    tenant_resource_registry: {
      async findOne(filter, options) {
        queries.push({ collection: "tenant_resource_registry.findOne", filter, options });
        return filter.resourceType === "student" || filter.resourceType === "course_offering" || filter.resourceType === "academic_program"
          ? { tenantId: filter.tenantId, resourceType: filter.resourceType, resourceId: filter.resourceId, status: "active" }
          : null;
      },
      find(filter, options) {
        queries.push({ collection: "tenant_resource_registry", filter, options });
        return { sort() { return this; }, limit() { return this; }, async toArray() {
          if (filter.resourceType === "course_offering") return [{ tenantId: filter.tenantId, resourceId: "offering-1" }];
          if (filter.resourceType === "academic_program") return [{ tenantId: filter.tenantId, resourceId: "program-1", displayName: "Bachelor of Computing", status: "active", updatedAt: new Date("2026-12-20T12:00:00.000Z") }];
          return [{ tenantId: filter.tenantId, resourceType: "enrollment", resourceId: "enrollment-1", displayName: "CS101-T1",
            parentResourceType: "course_offering", parentResourceId: "offering-1", status: "active",
            createdAt: new Date("2026-12-01T00:00:00.000Z"), updatedAt: new Date("2026-12-02T00:00:00.000Z"), createdBy: "staff-secret" }];
        } };
      }
    },
    tenant_registry: {
      async findOne(filter) {
        queries.push({ collection: "tenant_registry", filter });
        return { slug: filter.slug, status: "active" };
      }
    },
    academic_curricula: {
      find(filter, options) {
        queries.push({ collection: "academic_curricula", filter, options });
        return {
          sort(spec) { queries.push({ collection: "academic_curricula.sort", spec }); return this; },
          limit(value) { queries.push({ collection: "academic_curricula.limit", value }); return this; },
          async toArray() {
            return [{ _id: "curriculum-1", tenantId: filter.tenantId, programId: filter.programId,
              version: 3, title: "Bachelor of Computing", description: "Versioned curriculum",
              effectiveFrom: "2026-01-01", effectiveTo: null,
              requirements: [{ courseId: "CS101" }, { courseId: "CS102" }],
              status: "published", createdAt: new Date("2026-01-01T00:00:00.000Z"),
              updatedAt: new Date("2026-12-01T00:00:00.000Z"),
              publishedAt: new Date("2026-01-02T00:00:00.000Z"), createdBy: "registrar-secret", updatedBy: "staff-secret" }];
          }
        };
      }
    },
    academic_calendars: {
      find(filter, options) {
        queries.push({ collection: "academic_calendars", filter, options });
        return {
          sort() { return this; },
          limit() { return this; },
          async toArray() { return [{ _id: "calendar-1", tenantId: filter.tenantId, academicYearCode: "2026", name: "Academic Year 2026", timezone: "Africa/Kampala", startDate: new Date("2026-01-01T00:00:00.000Z"), endDate: new Date("2026-12-31T23:59:59.000Z"), status: "published", terms: [{ code: "T1", name: "Term One", startDate: new Date("2026-01-01T00:00:00.000Z"), endDate: new Date("2026-04-30T23:59:59.000Z"), status: "completed" }] }]; }
        };
      }
    },
    academic_course_offerings: {
      async findOne(filter, options) {
        queries.push({ collection: "academic_course_offerings.findOne", filter, options });
        return filter.status === "active" ? { _id: filter._id, tenantId: filter.tenantId } : null;
      },
      find(filter, options) {
        queries.push({ collection: "academic_course_offerings", filter, options });
        return {
          sort() { return this; },
          limit() { return this; },
          async toArray() {
            return [{ _id: "offering-1", tenantId: filter.tenantId, code: "CS101-T1",
              title: "Computing — Term One", courseId: "course-1", academicTermId: "calendar-1:T1",
              organizationId: "department-a", status: "active", maxEnrollment: 80,
              updatedAt: new Date("2026-12-17T11:00:00.000Z") }];
          }
        };
      }
    },
    academic_organizations: {
      find(filter, options) {
        queries.push({ collection: "academic_organizations", filter, options });
        return {
          sort() { return this; },
          limit() { return this; },
          async toArray() {
            return [{ _id: "org-1", tenantId: filter.tenantId, code: "CAMP", name: "Main Campus",
              type: "campus", parentId: filter.parentId, ancestorIds: [], depth: 0,
              status: filter.status, updatedAt: new Date("2026-12-17T12:00:00.000Z") }];
          }
        };
      }
    },
    admissions_intakes: {
      find(filter, options) {
        queries.push({ collection: "admissions_intakes", filter, options });
        return {
          sort() { return this; },
          limit(value) { this.resultLimit = value; return this; },
          async toArray() {
            return [{ _id: "intake-1", tenantId: filter.tenantId, programId: filter.programId ?? "program-1",
              code: "2027-UG", name: "2027 Undergraduate Intake",
              opensAt: new Date("2026-12-01T00:00:00.000Z"), closesAt: new Date("2027-03-01T00:00:00.000Z"),
              minimumQualificationScore: 50, acceptedQualificationCodes: ["UACE", "IB"],
              status: filter.status ?? "open", updatedAt: new Date("2026-11-20T00:00:00.000Z"),
              createdBy: "admissions-secret" }];
          }
        };
      }
    },
    learning_assignments: {
      async findOne(filter, options) {
        queries.push({ collection: "learning_assignments.findOne", filter, options });
        return { _id: filter._id, tenantId: filter.tenantId, createdBy: assignmentOwner, courseOfferingId: "offering-1" };
      },
      find(filter, options) {
        queries.push({ collection: "learning_assignments", filter, options });
        return {
          sort() { return this; },
          limit(value) { this.resultLimit = value; return this; },
          async toArray() {
            const ownStudentQuery = typeof filter.courseOfferingId !== "string";
            return [{ _id: "assignment-1", tenantId: filter.tenantId, courseOfferingId: ownStudentQuery ? "offering-1" : filter.courseOfferingId,
              title: ownStudentQuery ? "Final project" : "Arrays and Algorithms",
              instructions: ownStudentQuery ? "x".repeat(2500) : "Solve the supplied problems.",
              dueAt: new Date("2026-12-28T12:00:00.000Z"), status: "published",
              createdAt: new Date("2026-12-10T00:00:00.000Z"), updatedAt: new Date("2026-12-15T00:00:00.000Z"),
              createdBy: "lecturer-secret" }];
          }
        };
      }
    },
    learning_submissions: {
      find(filter, options) {
        queries.push({ collection: "learning_submissions", filter, options });
        return { sort() { return this; }, limit() { return this; }, async toArray() {
          return [{ _id: "submission-1", tenantId: filter.tenantId, studentResourceId: filter.studentResourceId,
            assignmentId: "assignment-1", responseText: "y".repeat(4500), status: "submitted", attempt: 2,
            feedback: "z".repeat(1200), reviewedAt: new Date("2026-12-03T00:00:00.000Z"),
            updatedAt: new Date("2026-12-03T00:00:00.000Z"), reviewedBy: "staff-secret" }];
        } };
      }
    },
    academic_grade_assessments: {
      find(filter, options) {
        queries.push({ collection: "academic_grade_assessments", filter, options });
        return {
          sort() { return this; },
          limit() { return this; },
          async toArray() {
            return [{ _id: "assessment-1", tenantId: filter.tenantId, courseOfferingId: filter.courseOfferingId,
              name: "Final Examination", description: "End of term assessment", maxScore: 100,
              weightPercentage: 60, status: "published", dueAt: new Date("2026-12-20T12:00:00.000Z"),
              createdAt: new Date("2026-11-01T00:00:00.000Z"), updatedAt: new Date("2026-12-01T00:00:00.000Z"),
              createdBy: "staff-secret", updatedBy: "staff-secret", scoreWriteGuardRevision: 4 }];
          }
        };
      }
    },
    library_catalog: {
      find(filter, options) {
        queries.push({ collection: "library_catalog", filter, options });
        return {
          sort(spec) { queries.push({ collection: "library_catalog.sort", spec }); return this; },
          limit(value) { queries.push({ collection: "library_catalog.limit", value }); return this; },
          async toArray() {
            return [{ _id: "book-1", tenantId: filter.tenantId, accessionNumber: "ACC-001",
              title: "Secure Distributed Systems", creators: ["A. Author"], materialType: "book",
              isbn: "9780306406157", subjects: ["distributed systems"], publicationYear: 2024,
              status: "active", createdBy: "librarian-secret", updatedBy: "librarian-secret",
              createdAt: new Date("2026-12-01T00:00:00.000Z"), updatedAt: new Date("2026-12-02T00:00:00.000Z") }];
          }
        };
      }
    },
    academic_courses: {
      find(filter, options) {
        queries.push({ collection: "academic_courses", filter, options });
        return {
          sort() { return this; },
          limit() { return this; },
          async toArray() {
            return [{
              _id: "course-1", tenantId: filter.tenantId, code: "CS101",
              title: "Computing", credits: 3, status: "active",
              updatedAt: new Date("2026-12-17T10:00:00.000Z")
            }];
          }
        };
      }
    }
  };
  const mongo = { isConnected: true, db: { collection(name) { return collections[name]; } } };
  const worker = {
    require() { return { workerId: "agent-worker", correlationId: "corr-1" }; },
    assertPermission(permission) {
      if (!["agent.execute", "audit.write"].includes(permission)) throw new Error("missing worker permission");
    }
  };
  const audit = { async append(...args) { audits.push(args); } };
  const tenantContext = new TenantContextService();
  const identities = new AgentWorkerIdentityService(mongo);
  const authorization = new AuthorizationService(tenantContext);
  const executor = new AgentWorkerToolExecutorService(mongo, identities, tenantContext, authorization, worker, audit);
  return { executor, queries, audits };
}

test("worker tool executor resolves current membership and reads only tenant-scoped academic courses", async () => {
  const f = fixture();
  const result = await f.executor.execute("academic.courses.list", { status: "active", limit: 10 }, "tenant-a", "user-a");
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].code, "CS101");
  assert.equal("tenantId" in result.items[0], false);
  const courseQuery = f.queries.find(query => query.collection === "academic_courses");
  assert.deepEqual(courseQuery.filter, { tenantId: "tenant-a", status: "active" });
  assert.deepEqual(f.audits.map(audit => audit[3]), ["started", "succeeded"]);
});

test("worker tool executor fails closed when membership or current permission is absent", async () => {
  const noMembership = fixture({ membership: false });
  await assert.rejects(noMembership.executor.execute("academic.courses.list", {}, "tenant-a", "user-a"), /membership could not be verified/);
  const noPermission = fixture({ permissions: [] });
  await assert.rejects(noPermission.executor.execute("academic.courses.list", {}, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(noPermission.queries.some(query => query.collection === "academic_courses"), false);
});

test("worker tool executor rejects unknown tools and unbounded arguments before database reads", async () => {
  const f = fixture();
  await assert.rejects(f.executor.execute("academic.grades.release", {}, "tenant-a", "user-a"), /not registered/);
  await assert.rejects(f.executor.execute("academic.courses.list", { tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported properties/);
  await assert.rejects(f.executor.execute("academic.courses.list", { limit: 1000 }, "tenant-a", "user-a"), /between 1 and 100/);
  assert.equal(f.queries.length, 0);
});


test("worker tool executor exposes academic calendars only after current tenant permission checks", async () => {
  const f = fixture({ permissions: ["academic.course.read", "academic.calendar.read"] });
  const definitions = f.executor.definitions();
  assert.ok(definitions.some(item => item.function.name === "academic.calendars.list"));
  const result = await f.executor.execute("academic.calendars.list", { limit: 10 }, "tenant-a", "user-a");
  assert.equal(result.items[0].academicYearCode, "2026");
  assert.equal(result.items[0].terms[0].code, "T1");
  const query = f.queries.find(item => item.collection === "academic_calendars");
  assert.deepEqual(query.filter, { tenantId: "tenant-a" });
  assert.equal(query.options.maxTimeMS, 5000);
  assert.equal("tenantId" in result.items[0], false);
  const denied = fixture({ permissions: ["academic.course.read"] });
  await assert.rejects(denied.executor.execute("academic.calendars.list", {}, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(denied.queries.some(item => item.collection === "academic_calendars"), false);
  await assert.rejects(f.executor.execute("academic.calendars.list", { tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported/);
  await assert.rejects(f.executor.execute("academic.calendars.list", { limit: 101 }, "tenant-a", "user-a"), /between 1 and 100/);
});


test("worker tool executor exposes tenant-scoped course offerings only with current permission", async () => {
  const f = fixture({ permissions: ["academic.course.read", "academic.course-offering.read"] });
  const definitions = f.executor.definitions();
  assert.ok(definitions.some(item => item.function.name === "academic.course-offerings.list"));
  const result = await f.executor.execute("academic.course-offerings.list", { status: "active", limit: 12 }, "tenant-a", "user-a");
  assert.equal(result.items[0].academicTermId, "calendar-1:T1");
  assert.equal(result.items[0].maxEnrollment, 80);
  assert.equal("tenantId" in result.items[0], false);
  const query = f.queries.find(item => item.collection === "academic_course_offerings");
  assert.deepEqual(query.filter, { tenantId: "tenant-a", status: "active" });
  assert.equal(query.options.maxTimeMS, 5000);
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const denied = fixture({ permissions: ["academic.course.read"] });
  await assert.rejects(denied.executor.execute("academic.course-offerings.list", {}, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(denied.queries.some(item => item.collection === "academic_course_offerings"), false);
  await assert.rejects(f.executor.execute("academic.course-offerings.list", { tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported/);
  await assert.rejects(f.executor.execute("academic.course-offerings.list", { status: "invalid" }, "tenant-a", "user-a"), /status filter/);
  await assert.rejects(f.executor.execute("academic.course-offerings.list", { limit: 101 }, "tenant-a", "user-a"), /between 1 and 100/);
});


test("worker tool executor discovers only active academic programmes within the current tenant", async () => {
  const f = fixture({ permissions: ["academic.resource.read"] });
  assert.ok(f.executor.definitions().some(item => item.function.name === "academic.programmes.list"));
  const result = await f.executor.execute("academic.programmes.list", { limit: 25 }, "tenant-a", "user-a");
  assert.deepEqual(result.items[0], {
    id: "program-1", name: "Bachelor of Computing", status: "active",
    updatedAt: "2026-12-20T12:00:00.000Z"
  });
  const query = f.queries.find(item => item.collection === "tenant_resource_registry" && item.filter.resourceType === "academic_program");
  assert.deepEqual(query.filter, { tenantId: "tenant-a", resourceType: "academic_program", status: "active" });
  assert.equal(query.options.maxTimeMS, 5000);
  assert.equal("tenantId" in result.items[0], false);
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const denied = fixture();
  await assert.rejects(denied.executor.execute("academic.programmes.list", {}, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(denied.queries.some(item => item.collection === "tenant_resource_registry" && item.filter.resourceType === "academic_program"), false);
  await assert.rejects(f.executor.execute("academic.programmes.list", { tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported/);
  await assert.rejects(f.executor.execute("academic.programmes.list", { limit: 101 }, "tenant-a", "user-a"), /between 1 and 100/);
});


test("worker tool executor exposes tenant-scoped organization hierarchy reads only with current permission", async () => {
  const f = fixture({ permissions: ["academic.course.read", "academic.organization.read"] });
  assert.ok(f.executor.definitions().some(item => item.function.name === "academic.organizations.list"));
  const result = await f.executor.execute("academic.organizations.list", { status: "active", limit: 20 }, "tenant-a", "user-a");
  assert.equal(result.items[0].name, "Main Campus");
  assert.equal(result.items[0].type, "campus");
  assert.equal("tenantId" in result.items[0], false);
  const query = f.queries.find(item => item.collection === "academic_organizations");
  assert.deepEqual(query.filter, { tenantId: "tenant-a", parentId: null, status: "active" });
  assert.equal(query.options.maxTimeMS, 5000);
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const denied = fixture({ permissions: ["academic.course.read"] });
  await assert.rejects(denied.executor.execute("academic.organizations.list", {}, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(denied.queries.some(item => item.collection === "academic_organizations"), false);
  await assert.rejects(f.executor.execute("academic.organizations.list", { tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported/);
  await assert.rejects(f.executor.execute("academic.organizations.list", { parentId: "" }, "tenant-a", "user-a"), /parent identifier/);
  await assert.rejects(f.executor.execute("academic.organizations.list", { status: "deleted" }, "tenant-a", "user-a"), /status is invalid/);
  await assert.rejects(f.executor.execute("academic.organizations.list", { limit: 101 }, "tenant-a", "user-a"), /between 1 and 100/);
});


test("worker tool executor exposes tenant-scoped gradebook assessment metadata only with current permission", async () => {
  const f = fixture({ permissions: ["academic.course.read", "academic.gradebook.read"] });
  assert.ok(f.executor.definitions().some(item => item.function.name === "academic.gradebook.assessments.list"));
  const result = await f.executor.execute("academic.gradebook.assessments.list", { courseOfferingId: "offering-1" }, "tenant-a", "user-a");
  assert.equal(result.items[0].name, "Final Examination");
  assert.equal(result.items[0].status, "published");
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  assert.equal("scoreWriteGuardRevision" in result.items[0], false);
  const offering = f.queries.find(item => item.collection === "academic_course_offerings.findOne");
  assert.deepEqual(offering.filter, { _id: "offering-1", tenantId: "tenant-a", status: "active" });
  const query = f.queries.find(item => item.collection === "academic_grade_assessments");
  assert.deepEqual(query.filter, { tenantId: "tenant-a", courseOfferingId: "offering-1" });
  assert.equal(query.options.maxTimeMS, 5000);
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const denied = fixture({ permissions: ["academic.course.read"] });
  await assert.rejects(denied.executor.execute("academic.gradebook.assessments.list", { courseOfferingId: "offering-1" }, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(denied.queries.some(item => item.collection === "academic_grade_assessments"), false);
  await assert.rejects(f.executor.execute("academic.gradebook.assessments.list", { courseOfferingId: "offering-1", tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported/);
  await assert.rejects(f.executor.execute("academic.gradebook.assessments.list", { courseOfferingId: "../tenant-b" }, "tenant-a", "user-a"), /course offering identifier/);
  await assert.rejects(f.executor.execute("academic.gradebook.assessments.list", { courseOfferingId: "offering-1", limit: 26 }, "tenant-a", "user-a"), /between 1 and 25/);
});


test("worker tool executor exposes tenant-scoped admissions intake metadata only with current admissions permission", async () => {
  const f = fixture({ permissions: ["academic.course.read", "admissions.intake.read"] });
  assert.ok(f.executor.definitions().some(item => item.function.name === "admissions.intakes.list"));
  const result = await f.executor.execute("admissions.intakes.list", { programId: "program-1", status: "open", limit: 10 }, "tenant-a", "user-a");
  assert.equal(result.items[0].name, "2027 Undergraduate Intake");
  assert.deepEqual(result.items[0].acceptedQualificationCodes, ["UACE", "IB"]);
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  const query = f.queries.find(item => item.collection === "admissions_intakes");
  assert.deepEqual(query.filter, { tenantId: "tenant-a", programId: "program-1", status: "open" });
  assert.equal(query.options.maxTimeMS, 5000);
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const denied = fixture({ permissions: ["academic.course.read"] });
  await assert.rejects(denied.executor.execute("admissions.intakes.list", {}, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(denied.queries.some(item => item.collection === "admissions_intakes"), false);
  await assert.rejects(f.executor.execute("admissions.intakes.list", { tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported/);
  await assert.rejects(f.executor.execute("admissions.intakes.list", { programId: "../tenant-b" }, "tenant-a", "user-a"), /programme identifier/);
  await assert.rejects(f.executor.execute("admissions.intakes.list", { status: "pending" }, "tenant-a", "user-a"), /status filter/);
  await assert.rejects(f.executor.execute("admissions.intakes.list", { limit: 51 }, "tenant-a", "user-a"), /between 1 and 50/);
});


test("worker returns only enrolments for the authenticated student's unique active identity link", async () => {
  const studentLinks = [{ tenantId: "tenant-a", subjectId: "user-a", studentResourceId: "student-a",
    linkedAt: new Date("2026-01-01T00:00:00.000Z"), linkedBy: "registrar-a" }];
  const f = fixture({ permissions: ["academic.enrollment.self.read"], roles: ["student"], studentLinks });
  const result = await f.executor.execute("academic.enrollments.mine.list", {}, "tenant-a", "user-a");
  assert.equal(result.items[0].resourceId, "enrollment-1");
  assert.equal("createdBy" in result.items[0], false);
  assert.deepEqual(f.queries.find(q => q.collection === "tenant_student_identity_links").filter,
    { tenantId: "tenant-a", subjectId: "user-a", status: "ACTIVE" });
  assert.deepEqual(f.queries.find(q => q.collection === "tenant_resource_registry").filter,
    { tenantId: "tenant-a", resourceType: "enrollment", studentResourceId: "student-a" });
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const notStudent = fixture({ permissions: ["academic.enrollment.self.read"], roles: ["lecturer"], studentLinks });
  await assert.rejects(notStudent.executor.execute("academic.enrollments.mine.list", {}, "tenant-a", "user-a"), /student tenant membership/);
  const noPermission = fixture({ roles: ["student"], studentLinks });
  await assert.rejects(noPermission.executor.execute("academic.enrollments.mine.list", {}, "tenant-a", "user-a"), /lacks a required permission/);
  const ambiguous = fixture({ permissions: ["academic.enrollment.self.read"], roles: ["student"], studentLinks: [...studentLinks, ...studentLinks] });
  await assert.rejects(ambiguous.executor.execute("academic.enrollments.mine.list", {}, "tenant-a", "user-a"), /single valid active student identity link/);
  await assert.rejects(f.executor.execute("academic.enrollments.mine.list", { studentId: "student-b" }, "tenant-a", "user-a"), /does not accept/);
});


test("worker tool executor exposes tenant-scoped learning assignments only with current permission", async () => {
  const f = fixture({ permissions: ["academic.course.read", "learning.assignment.read"] });
  assert.ok(f.executor.definitions().some(item => item.function.name === "learning.assignments.list"));
  const result = await f.executor.execute("learning.assignments.list", { courseOfferingId: "offering-1", limit: 3 }, "tenant-a", "user-a");
  assert.equal(result.items[0].title, "Arrays and Algorithms");
  assert.equal(result.items[0].instructions, "Solve the supplied problems.");
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  const offering = f.queries.find(item => item.collection === "tenant_resource_registry.findOne");
  assert.deepEqual(offering.filter, { tenantId: "tenant-a", resourceType: "course_offering", resourceId: "offering-1", status: "active" });
  assert.equal(offering.options.maxTimeMS, 5000);
  const query = f.queries.find(item => item.collection === "learning_assignments");
  assert.deepEqual(query.filter, { tenantId: "tenant-a", courseOfferingId: "offering-1" });
  assert.equal(query.options.maxTimeMS, 5000);
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const denied = fixture({ permissions: ["academic.course.read"] });
  await assert.rejects(denied.executor.execute("learning.assignments.list", { courseOfferingId: "offering-1" }, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(denied.queries.some(item => item.collection === "learning_assignments"), false);
  await assert.rejects(f.executor.execute("learning.assignments.list", { courseOfferingId: "offering-1", tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported/);
  await assert.rejects(f.executor.execute("learning.assignments.list", { courseOfferingId: "../tenant-b" }, "tenant-a", "user-a"), /course offering identifier/);
  await assert.rejects(f.executor.execute("learning.assignments.list", { courseOfferingId: "offering-1", limit: 6 }, "tenant-a", "user-a"), /between 1 and 5/);
});


test("worker lists only published assignments for the student's active offerings and own bounded submission", async () => {
  const studentLinks = [{ tenantId: "tenant-a", subjectId: "user-a", studentResourceId: "student-a",
    linkedAt: new Date("2026-01-01T00:00:00.000Z"), linkedBy: "registrar-a" }];
  const f = fixture({ permissions: ["learning.assignment.self.read"], roles: ["student"], studentLinks });
  const result = await f.executor.execute("learning.assignments.mine.list", {}, "tenant-a", "user-a");
  assert.equal(result.items[0].id, "assignment-1");
  assert.equal(result.items[0].instructions.length, 800);
  assert.equal(result.items[0].submission.responseText.length, 1200);
  assert.equal(result.items[0].submission.feedback.length, 400);
  assert.equal("createdBy" in result.items[0], false);
  assert.equal("reviewedBy" in result.items[0].submission, false);
  assert.deepEqual(f.queries.find(q => q.collection === "learning_assignments").filter, {
    tenantId: "tenant-a", courseOfferingId: { $in: ["offering-1"] }, status: { $in: ["published", "closed"] }
  });
  assert.deepEqual(f.queries.find(q => q.collection === "learning_submissions").filter, {
    tenantId: "tenant-a", studentResourceId: "student-a", assignmentId: { $in: ["assignment-1"] }
  });
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const denied = fixture({ permissions: ["academic.enrollment.self.read"], roles: ["student"], studentLinks });
  await assert.rejects(denied.executor.execute("learning.assignments.mine.list", {}, "tenant-a", "user-a"), /lacks a required permission/);
  await assert.rejects(f.executor.execute("learning.assignments.mine.list", { studentId: "student-b" }, "tenant-a", "user-a"), /does not accept/);
});


test("worker lists submissions only for an assignment created by the authenticated instructor", async () => {
  const f = fixture({ permissions: ["learning.submission.review"] });
  assert.ok(f.executor.definitions().some(item => item.function.name === "learning.submissions.list"));
  const result = await f.executor.execute("learning.submissions.list", { assignmentId: "assignment-1" }, "tenant-a", "user-a");
  assert.equal(result.items[0].responseText.length, 2000);
  assert.equal(result.items[0].feedback.length, 500);
  assert.equal("studentResourceId" in result.items[0], false);
  assert.equal("studentSubjectId" in result.items[0], false);
  assert.equal("reviewedBy" in result.items[0], false);
  assert.deepEqual(f.queries.find(q => q.collection === "learning_assignments.findOne").filter,
    { _id: "assignment-1", tenantId: "tenant-a" });
  assert.deepEqual(f.queries.find(q => q.collection === "learning_submissions").filter,
    { tenantId: "tenant-a", assignmentId: "assignment-1" });
  assert.deepEqual(f.queries.find(q => q.collection === "learning_submissions").options.sort, { createdAt: 1, _id: 1 });
  assert.equal(f.queries.find(q => q.collection === "learning_submissions").options.limit, 10);
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const denied = fixture({ permissions: ["learning.assignment.read"] });
  await assert.rejects(denied.executor.execute("learning.submissions.list", { assignmentId: "assignment-1" }, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(denied.queries.some(q => q.collection === "learning_assignments.findOne"), false);
  const otherCreator = fixture({ permissions: ["learning.submission.review"], assignmentOwner: "lecturer-b" });
  await assert.rejects(otherCreator.executor.execute("learning.submissions.list", { assignmentId: "assignment-1" }, "tenant-a", "user-a"), /Only the authenticated creator/);
  assert.equal(otherCreator.queries.some(q => q.collection === "learning_submissions"), false);
  await assert.rejects(f.executor.execute("learning.submissions.list", { assignmentId: "../tenant-b" }, "tenant-a", "user-a"), /assignment identifier/);
  await assert.rejects(f.executor.execute("learning.submissions.list", { assignmentId: "assignment-1", tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported/);
});


test("worker tool executor lists only tenant-scoped academic curriculum summaries with current permission", async () => {
  const f = fixture({ permissions: ["academic.curriculum.read"] });
  assert.ok(f.executor.definitions().some(item => item.function.name === "academic.curricula.list"));
  const result = await f.executor.execute("academic.curricula.list", { programId: "program-1", limit: 10 }, "tenant-a", "user-a");
  assert.equal(result.items[0].title, "Bachelor of Computing");
  assert.equal(result.items[0].requirementCount, 2);
  assert.equal("requirements" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  assert.deepEqual(f.queries.find(item => item.collection === "tenant_resource_registry.findOne").filter,
    { tenantId: "tenant-a", resourceType: "academic_program", resourceId: "program-1", status: "active" });
  const query = f.queries.find(item => item.collection === "academic_curricula");
  assert.deepEqual(query.filter, { tenantId: "tenant-a", programId: "program-1" });
  assert.equal(query.options.maxTimeMS, 5000);
  assert.deepEqual(f.queries.find(item => item.collection === "academic_curricula.sort").spec, { version: -1, _id: 1 });
  assert.equal(f.queries.find(item => item.collection === "academic_curricula.limit").value, 10);
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const denied = fixture();
  await assert.rejects(denied.executor.execute("academic.curricula.list", { programId: "program-1" }, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(denied.queries.some(item => item.collection === "academic_curricula"), false);
  await assert.rejects(f.executor.execute("academic.curricula.list", { programId: "../tenant-b" }, "tenant-a", "user-a"), /programme identifier/);
  await assert.rejects(f.executor.execute("academic.curricula.list", { programId: "program-1", limit: 51 }, "tenant-a", "user-a"), /between 1 and 50/);
  await assert.rejects(f.executor.execute("academic.curricula.list", { programId: "program-1", tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported/);
});


test("worker advertises the complete allowlisted read-only tool surface with strict input schemas", () => {
  const f = fixture();
  const definitions = f.executor.definitions();
  const expectedToolIds = [
    "academic.courses.list",
    "academic.calendars.list",
    "academic.curricula.list",
    "academic.course-offerings.list",
    "academic.organizations.list",
    "academic.programmes.list",
    "academic.gradebook.assessments.list",
    "admissions.intakes.list",
    "academic.enrollments.mine.list",
    "learning.assignments.list",
    "learning.assignments.mine.list",
    "learning.submissions.list",
    "library.catalog.search"
  ];
  const actualToolIds = definitions.map(item => item.function.name).sort();
  assert.deepEqual(actualToolIds, [...expectedToolIds].sort());
  assert.equal(new Set(actualToolIds).size, expectedToolIds.length);
  for (const definition of definitions) {
    assert.equal(definition.type, "function");
    assert.equal(definition.function.parameters.type, "object");
    assert.equal(definition.function.parameters.additionalProperties, false);
  }
});


test("worker tool executor searches only active tenant library catalogue records with current permission and bounded fields", async () => {
  const f = fixture({ permissions: ["academic.course.read", "library.catalog.read"] });
  assert.ok(f.executor.definitions().some(item => item.function.name === "library.catalog.search"));
  const result = await f.executor.execute("library.catalog.search", { query: "distributed", materialType: "book", limit: 7 }, "tenant-a", "user-a");
  assert.equal(result.items[0].title, "Secure Distributed Systems");
  assert.equal(result.items[0].isbn, "9780306406157");
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  const query = f.queries.find(item => item.collection === "library_catalog");
  assert.deepEqual(query.filter, { tenantId: "tenant-a", status: "active", materialType: "book",
    $or: [
      { title: { $regex: "distributed", $options: "i" } },
      { accessionNumber: { $regex: "distributed", $options: "i" } },
      { creators: { $regex: "distributed", $options: "i" } },
      { subjects: { $regex: "distributed", $options: "i" } }
    ] });
  assert.equal(query.options.maxTimeMS, 5000);
  assert.deepEqual(f.audits.slice(-2).map(item => item[3]), ["started", "succeeded"]);
  const denied = fixture({ permissions: ["academic.course.read"] });
  await assert.rejects(denied.executor.execute("library.catalog.search", {}, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(denied.queries.some(item => item.collection === "library_catalog"), false);
  await assert.rejects(f.executor.execute("library.catalog.search", { tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported/);
  await assert.rejects(f.executor.execute("library.catalog.search", { query: " " }, "tenant-a", "user-a"), /1–120 characters/);
  await assert.rejects(f.executor.execute("library.catalog.search", { materialType: "archive" }, "tenant-a", "user-a"), /material type/);
  await assert.rejects(f.executor.execute("library.catalog.search", { limit: 51 }, "tenant-a", "user-a"), /between 1 and 50/);
});
