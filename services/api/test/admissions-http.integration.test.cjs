const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");

const tenants = ["admissions-university-a", "admissions-university-b"];
const reviewerPermissions = [
  "academic.resource.create", "academic.resource.read",
  "admissions.intake.create", "admissions.intake.read", "admissions.intake.manage",
  "admissions.application.read", "admissions.application.review", "admissions.application.decide",
  "admissions.application.provision"
];
const applicantPermissions = [
  "admissions.intake.read", "admissions.application.submit",
  "admissions.application.self.read", "admissions.application.withdraw"
];

function headers(credential, tenantId) {
  return { authorization: "Bearer " + credential, "x-tenant-id": tenantId };
}

test("admissions HTTP lifecycle enforces tenant isolation, eligibility, reviewer separation and audit on MongoDB replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_admissions_" + process.pid + "_" + Date.now();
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
          if (!["admissions-reviewer", "admissions-applicant", "admissions-applicant-b"].includes(credential)) return null;
          const activeTenantId = tenants.includes(tenantHint) ? tenantHint : undefined;
          const applicant = credential !== "admissions-reviewer";
          return {
            subjectId: credential === "admissions-reviewer" ? "admissions-reviewer-subject" : "admissions-applicant-subject",
            tenantIds: tenants,
            ...(activeTenantId ? { activeTenantId } : {}),
            roles: applicant ? ["applicant"] : ["institution-admin"],
            permissions: applicant ? applicantPermissions : reviewerPermissions,
            mfaVerified: true
          };
        }
      })
      .compile();
    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    mongo = app.get(MongoService, { strict: false });
    const inject = (method, url, tenantId, payload, credential = "admissions-reviewer") =>
      app.getHttpAdapter().getInstance().inject({
        method, url, headers: headers(credential, tenantId),
        ...(payload === undefined ? {} : { payload })
      });

    const program = await inject("POST", "/academic/resources", tenants[0], {
      resourceType: "academic_program", resourceId: "program-2027",
      displayName: "Bachelor of Computing"
    });
    assert.equal(program.statusCode, 201);

    const programmeRegister = await inject("GET",
      "/academic/resources?resourceType=academic_program&status=active&limit=100", tenants[0]);
    assert.equal(programmeRegister.statusCode, 200);
    assert.deepEqual(programmeRegister.json().items.map(item => ({
      resourceType: item.resourceType, resourceId: item.resourceId, displayName: item.displayName, status: item.status
    })), [{
      resourceType: "academic_program", resourceId: "program-2027",
      displayName: "Bachelor of Computing", status: "active"
    }]);
    assert.equal(programmeRegister.json().items[0].createdBy, undefined);
    assert.equal(programmeRegister.json().items[0].studentResourceId, undefined);

    const now = Date.now();
    const intakeResponse = await inject("POST", "/admissions/intakes", tenants[0], {
      programId: "program-2027", code: "2027-INTAKE-A", name: "September 2027 admissions",
      opensAt: new Date(now - 60000).toISOString(),
      closesAt: new Date(now + 3600000).toISOString(),
      minimumQualificationScore: 60, acceptedQualificationCodes: ["DIPLOMA", "DEGREE"]
    });
    assert.equal(intakeResponse.statusCode, 201);
    const intake = intakeResponse.json();
    assert.equal(intake.status, "draft");

    const opened = await inject("POST", "/admissions/intakes/" + intake._id + "/open", tenants[0], {
      expectedUpdatedAt: intake.updatedAt
    });
    assert.equal(opened.statusCode, 201);
    assert.equal(opened.json().status, "open");

    const submitted = await inject("POST", "/admissions/applications", tenants[0], {
      intakeId: intake._id, applicantName: "Ada Applicant", contactEmail: "ada@example.edu",
      qualificationCode: "DIPLOMA", qualificationScore: 82, applicantSubjectId: "forged-subject"
    }, "admissions-applicant");
    assert.equal(submitted.statusCode, 201);
    const application = submitted.json();
    assert.equal(application.eligibilityStatus, "eligible");
    assert.equal(application.applicantSubjectId, undefined);
    assert.equal(application.tenantId, undefined);

    const duplicate = await inject("POST", "/admissions/applications", tenants[0], {
      intakeId: intake._id, applicantName: "Ada Applicant", contactEmail: "ada@example.edu",
      qualificationCode: "DIPLOMA", qualificationScore: 82
    }, "admissions-applicant");
    assert.equal(duplicate.statusCode, 409);

    const forbiddenQueue = await inject("GET", "/admissions/applications", tenants[0], undefined, "admissions-applicant");
    assert.equal(forbiddenQueue.statusCode, 403);
    const selfList = await inject("GET", "/admissions/me/applications", tenants[0], undefined, "admissions-applicant");
    assert.equal(selfList.statusCode, 200);
    assert.deepEqual(selfList.json().items.map(item => item._id), [application._id]);

    const withdrawalWithoutReason = await inject("POST", "/admissions/applications/" + application._id + "/withdraw", tenants[0], {
      expectedUpdatedAt: application.updatedAt
    }, "admissions-applicant");
    assert.equal(withdrawalWithoutReason.statusCode, 400);

    const review = await inject("POST", "/admissions/applications/" + application._id + "/review", tenants[0], {
      expectedUpdatedAt: application.updatedAt
    });
    assert.equal(review.statusCode, 201);
    assert.equal(review.json().status, "under_review");
    const decision = await inject("POST", "/admissions/applications/" + application._id + "/decision", tenants[0], {
      expectedUpdatedAt: review.json().updatedAt,
      decision: "accepted", reason: "Prior qualification and eligibility evidence verified."
    });
    assert.equal(decision.statusCode, 201);
    assert.equal(decision.json().status, "accepted");

    // Admission acceptance is not itself student provisioning. The registrar action
    // must fail closed until the applicant has an active student membership.
    const provisionUrl = "/admissions/applications/" + application._id + "/provision-student";
    const membershipMissing = await inject("POST", provisionUrl, tenants[0], {
      expectedUpdatedAt: decision.json().updatedAt
    });
    assert.equal(membershipMissing.statusCode, 403);
    assert.equal(await mongo.db.collection("tenant_resource_registry").countDocuments({
      tenantId: tenants[0], resourceType: "student"
    }), 0);

    const membershipNow = new Date();
    await mongo.db.collection("tenant_memberships").insertOne({
      _id: "admissions-applicant-student-membership",
      tenantId: tenants[0],
      subjectId: "admissions-applicant-subject",
      status: "active",
      roles: ["student"],
      permissions: [],
      createdAt: membershipNow,
      updatedAt: membershipNow
    });

    const provisioned = await inject("POST", provisionUrl, tenants[0], {
      expectedUpdatedAt: decision.json().updatedAt
    });
    assert.equal(provisioned.statusCode, 201);
    const provisionedBody = provisioned.json();
    assert.equal(provisionedBody.applicationId, application._id);
    assert.equal(provisionedBody.programId, "program-2027");
    assert.equal(provisionedBody.provisioned, true);
    assert.equal(provisionedBody.alreadyProvisioned, false);
    assert.equal(typeof provisionedBody.studentResourceId, "string");
    assert.ok(provisionedBody.studentResourceId.length > 0);

    const student = await mongo.db.collection("tenant_resource_registry").findOne({
      tenantId: tenants[0], resourceType: "student", resourceId: provisionedBody.studentResourceId
    });
    assert.equal(student.status, "active");
    assert.equal(student.parentResourceType, "academic_program");
    assert.equal(student.parentResourceId, "program-2027");

    const identityLink = await mongo.db.collection("tenant_student_identity_links").findOne({
      tenantId: tenants[0], subjectId: "admissions-applicant-subject", status: "ACTIVE"
    });
    assert.equal(identityLink.studentResourceId, provisionedBody.studentResourceId);

    const retryProvision = await inject("POST", provisionUrl, tenants[0], {
      expectedUpdatedAt: decision.json().updatedAt
    });
    assert.equal(retryProvision.statusCode, 201);
    assert.equal(retryProvision.json().alreadyProvisioned, true);
    assert.equal(retryProvision.json().studentResourceId, provisionedBody.studentResourceId);
    assert.equal(await mongo.db.collection("tenant_resource_registry").countDocuments({
      tenantId: tenants[0], resourceType: "student"
    }), 1);

    const crossTenantSelfList = await inject("GET", "/admissions/me/applications", tenants[1], undefined, "admissions-applicant-b");
    assert.equal(crossTenantSelfList.statusCode, 200);
    assert.deepEqual(crossTenantSelfList.json().items, []);
    const tenantAIntakes = await inject("GET", "/admissions/intakes?limit=100", tenants[0]);
    const tenantBIntakes = await inject("GET", "/admissions/intakes?limit=100", tenants[1]);
    assert.deepEqual(tenantAIntakes.json().items.map(item => item._id), [intake._id]);
    assert.deepEqual(tenantBIntakes.json().items, []);

    const events = await mongo.db.collection("outbox_events").find({
      tenantId: tenants[0],
      aggregateType: { $in: ["admissions-intake", "admission-application"] }
    }).toArray();
    assert.deepEqual(events.map(event => event.eventType).sort(), [
      "admissions.application.decision.recorded",
      "admissions.application.review.started",
      "admissions.application.student.provisioned",
      "admissions.application.submitted",
      "admissions.intake.created",
      "admissions.intake.opened"
    ]);
  } finally {
    if (mongo) await mongo.db.dropDatabase();
    if (app) await app.close();
    if (previousUri === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previousUri;
    if (previousDatabase === undefined) delete process.env.MONGODB_DATABASE; else process.env.MONGODB_DATABASE = previousDatabase;
  }
});
