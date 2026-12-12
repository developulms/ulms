const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");

const tenantIds = ["student-enrollment-a", "student-enrollment-b"];
const studentResourceId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const offeringId = "offering-2027-a";
const studentPermissions = [
  "academic.course-offering.read",
  "academic.enrollment.self.read",
  "academic.enrollment.self.register",
  "academic.enrollment.self.withdraw"
];

function headers(credential, tenantId) {
  return { authorization: "Bearer " + credential, "x-tenant-id": tenantId };
}

test("student self-enrollment HTTP APIs enforce trusted identity, tenant isolation and duplicate protection on a MongoDB replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_student_enrollment_" + process.pid + "_" + Date.now();
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;
  let app;
  let mongo;
  try {
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async (credential, tenantHint) => {
          if (!["student-self-enrollment", "student-self-enrollment-readonly"].includes(credential)) return null;
          const activeTenantId = tenantIds.includes(tenantHint) ? tenantHint : undefined;
          return {
            subjectId: "student-subject-a",
            tenantIds,
            ...(activeTenantId ? { activeTenantId } : {}),
            roles: ["student"],
            permissions: credential === "student-self-enrollment"
              ? studentPermissions : ["academic.course-offering.read", "academic.enrollment.self.read"],
            mfaVerified: true
          };
        }
      })
      .compile();
    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    mongo = app.get(MongoService, { strict: false });
    const now = new Date();
    const utcDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const yesterday = new Date(utcDay.getTime() - 86400000);
    const tomorrow = new Date(utcDay.getTime() + 86400000);
    await mongo.db.collection("academic_calendars").insertOne({
      _id: "calendar-2027", tenantId: tenantIds[0], academicYearCode: "2027",
      name: "Academic Year 2027", timezone: "UTC",
      startDate: new Date("2026-01-01T00:00:00.000Z"), endDate: new Date("2027-12-31T00:00:00.000Z"),
      status: "published",
      terms: [
        { code: "SEM1", name: "Semester 1", startDate: new Date("2026-01-01T00:00:00.000Z"), endDate: new Date("2027-06-30T00:00:00.000Z"), status: "active", registrationStartDate: yesterday, registrationEndDate: tomorrow },
        { code: "SEM2", name: "Semester 2", startDate: new Date("2026-07-01T00:00:00.000Z"), endDate: new Date("2027-12-31T00:00:00.000Z"), status: "scheduled", registrationStartDate: new Date("2000-01-01T00:00:00.000Z"), registrationEndDate: new Date("2000-01-31T00:00:00.000Z") }
      ],
      createdBy: "registrar-1", updatedBy: "registrar-1", createdAt: now, updatedAt: now, publishedAt: now
    });
    await mongo.db.collection("academic_course_offerings").insertMany([
      {
        _id: offeringId, tenantId: tenantIds[0], code: "CS101-2027", title: "Computing 101",
        courseId: "course-101", academicTermId: "calendar-2027:SEM1", organizationId: "faculty-1",
        status: "active", gradebookGuardRevision: 0, createdAt: now, updatedAt: now
      },
      {
        _id: "offering-2027-b", tenantId: tenantIds[0], code: "MATH201-2027", title: "Mathematics 201",
        courseId: "course-999", academicTermId: "calendar-2027:SEM1", organizationId: "faculty-1",
        status: "active", gradebookGuardRevision: 0, createdAt: now, updatedAt: now
      },
      {
        _id: "offering-2027-closed", tenantId: tenantIds[0], code: "CS102-2027", title: "Computing 102",
        courseId: "course-101", academicTermId: "calendar-2027:SEM2", organizationId: "faculty-1",
        status: "active", gradebookGuardRevision: 0, createdAt: now, updatedAt: now
      }
    ]);
    await mongo.db.collection("tenant_resource_registry").insertMany([
      {
        _id: "student-record-a", tenantId: tenantIds[0], resourceType: "student",
        resourceId: studentResourceId, displayName: "Ada Student", status: "active",
        parentResourceType: "academic_program", parentResourceId: "program-2027",
        createdBy: "registrar-1", createdAt: now, updatedAt: now
      },
      {
        _id: "offering-resource-a", tenantId: tenantIds[0], resourceType: "course_offering",
        resourceId: offeringId, displayName: "Computing 101", status: "active",
        createdBy: "registrar-1", createdAt: now, updatedAt: now
      },
      {
        _id: "offering-resource-b", tenantId: tenantIds[0], resourceType: "course_offering",
        resourceId: "offering-2027-b", displayName: "Mathematics 201", status: "active",
        createdBy: "registrar-1", createdAt: now, updatedAt: now
      },
      {
        _id: "offering-resource-closed", tenantId: tenantIds[0], resourceType: "course_offering",
        resourceId: "offering-2027-closed", displayName: "Computing 102", status: "active",
        createdBy: "registrar-1", createdAt: now, updatedAt: now
      },
      {
        _id: "program-resource-a", tenantId: tenantIds[0], resourceType: "academic_program",
        resourceId: "program-2027", displayName: "Bachelor of Computing", status: "active",
        createdBy: "registrar-1", createdAt: now, updatedAt: now
      }
    ]);
    await mongo.db.collection("academic_curricula").insertOne({
      _id: "curriculum-program-2027-v1", tenantId: tenantIds[0], programId: "program-2027",
      version: 1, title: "Bachelor of Computing Curriculum", effectiveFrom: "2026-01-01",
      requirements: [{ courseId: "course-101", requirementType: "required", credits: 3 }],
      status: "published", createdBy: "registrar-1", updatedBy: "registrar-1",
      createdAt: now, updatedAt: now, publishedAt: now, publishedBy: "registrar-1"
    });
    await mongo.db.collection("tenant_memberships").insertOne({
      tenantId: tenantIds[0], subjectId: "student-subject-a", status: "active",
      roles: ["student"], permissions: studentPermissions, createdAt: now, updatedAt: now
    });
    await mongo.db.collection("tenant_student_identity_links").insertOne({
      tenantId: tenantIds[0], subjectId: "student-subject-a", studentResourceId,
      status: "ACTIVE", linkedAt: now, linkedBy: "registrar-1"
    });

    const inject = (method, url, tenantId, payload, credential = "student-self-enrollment") =>
      app.getHttpAdapter().getInstance().inject({
        method, url, headers: headers(credential, tenantId),
        ...(payload === undefined ? {} : { payload })
      });

    const activeOfferings = await inject("GET", "/academic/enrollments/me/available-offerings", tenantIds[0]);
    assert.equal(activeOfferings.statusCode, 200);
    assert.deepEqual(activeOfferings.json().items.map(item => item._id), [offeringId]);

    const closedRegistration = await inject("POST", "/academic/enrollments/me", tenantIds[0], {
      courseOfferingId: "offering-2027-closed"
    });
    assert.equal(closedRegistration.statusCode, 409);

    const outsideCurriculum = await inject("POST", "/academic/enrollments/me", tenantIds[0], {
      courseOfferingId: "offering-2027-b"
    });
    assert.equal(outsideCurriculum.statusCode, 403);

    const before = await inject("GET", "/academic/enrollments/me", tenantIds[0]);
    assert.equal(before.statusCode, 200);
    assert.deepEqual(before.json().items, []);

    const forgedStudent = await inject("POST", "/academic/enrollments/me", tenantIds[0], {
      courseOfferingId: offeringId, studentResourceId: "another-student"
    });
    assert.equal(forgedStudent.statusCode, 400);

    const created = await inject("POST", "/academic/enrollments/me", tenantIds[0], {
      courseOfferingId: offeringId
    });
    assert.equal(created.statusCode, 201);
    assert.equal(created.json().parentResourceId, offeringId);
    assert.equal(created.json().status, "active");
    assert.equal(created.json().studentResourceId, undefined);
    assert.equal(created.json().tenantId, undefined);

    const duplicate = await inject("POST", "/academic/enrollments/me", tenantIds[0], {
      courseOfferingId: offeringId
    });
    assert.equal(duplicate.statusCode, 409);

    const readonlyWithdraw = await inject("POST", "/academic/enrollments/me/" + created.json().resourceId + "/withdraw", tenantIds[0], {
      expectedUpdatedAt: created.json().updatedAt,
      reason: "Student requested course withdrawal."
    }, "student-self-enrollment-readonly");
    assert.equal(readonlyWithdraw.statusCode, 403);

    const withdrawn = await inject("POST", "/academic/enrollments/me/" + created.json().resourceId + "/withdraw", tenantIds[0], {
      expectedUpdatedAt: created.json().updatedAt,
      reason: "Student requested course withdrawal."
    });
    assert.equal(withdrawn.statusCode, 201);
    assert.equal(withdrawn.json().status, "archived");

    const reRegistered = await inject("POST", "/academic/enrollments/me", tenantIds[0], {
      courseOfferingId: offeringId
    });
    assert.equal(reRegistered.statusCode, 201);
    assert.notEqual(reRegistered.json().resourceId, created.json().resourceId);

    const history = await inject("GET", "/academic/enrollments/me", tenantIds[0]);
    assert.equal(history.statusCode, 200);
    assert.equal(history.json().items.length, 2);
    assert.deepEqual(history.json().items.map(item => item.status).sort(), ["active", "archived"]);
    assert.equal(history.json().items.every(item => item.studentResourceId === undefined && item.tenantId === undefined), true);

    const readonlyDenied = await inject("POST", "/academic/enrollments/me", tenantIds[0], {
      courseOfferingId: offeringId
    }, "student-self-enrollment-readonly");
    assert.equal(readonlyDenied.statusCode, 403);

    const crossTenant = await inject("GET", "/academic/enrollments/me", tenantIds[1]);
    assert.equal(crossTenant.statusCode, 403);

    const events = await mongo.db.collection("outbox_events").find({
      tenantId: tenantIds[0], eventType: { $in: ["academic.enrollment.self.registered", "academic.enrollment.self.listed", "academic.enrollment.self.offerings.listed", "academic.enrollment.self.withdrawn"] }
    }).toArray();
    assert.equal(events.length, 6);
    assert.ok(events.every(event => event.payload.studentResourceId === undefined));
  } finally {
    if (mongo) await mongo.db.dropDatabase();
    if (app) await app.close();
    if (previousUri === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previousUri;
    if (previousDatabase === undefined) delete process.env.MONGODB_DATABASE; else process.env.MONGODB_DATABASE = previousDatabase;
  }
});
