const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");

const tenantIds = ["gradebook-university-a", "gradebook-university-b"];
const permissions = [
  "academic.gradebook.read",
  "academic.gradebook.assessment.create",
  "academic.gradebook.assessment.open",
  "academic.gradebook.score.read",
  "academic.gradebook.score.write",
  "academic.gradebook.assessment.submit",
  "academic.gradebook.assessment.moderate",
  "academic.gradebook.assessment.reopen",
  "academic.gradebook.scheme.read",
  "academic.gradebook.scheme.create",
  "academic.gradebook.scheme.activate",
  "academic.gradebook.scheme.retire"
];

function headers(tenantId, credential = "gradebook-tenant-integration-user") {
  return {
    authorization: "Bearer " + credential,
    "x-tenant-id": tenantId
  };
}

test("gradebook assessment HTTP APIs enforce tenant isolation and transactionally open assessments on a replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_gradebook_tenant_" + process.pid + "_" + Date.now();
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
          if (!["gradebook-tenant-integration-user", "gradebook-independent-moderator"].includes(credential)) return null;
          if (!tenantIds.includes(tenantHint)) return null;
          return {
            subjectId: credential === "gradebook-independent-moderator" ? "gradebook-independent-moderator-subject" : "gradebook-tenant-integration-subject",
            tenantIds,
            activeTenantId: tenantHint,
            roles: ["lecturer"],
            permissions,
            mfaVerified: true
          };
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    mongo = app.get(MongoService, { strict: false });
    await mongo.db.collection("academic_course_offerings").insertMany(tenantIds.map((tenantId, index) => ({
      _id: index === 0 ? "course-offering-2026-a" : "course-offering-2026-b",
      tenantId,
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date()
    })));

    await mongo.db.collection("tenant_resource_registry").insertMany(tenantIds.map((tenantId, index) => ({
      _id: "gradebook-enrollment-record-" + index,
      tenantId,
      resourceType: "enrollment",
      resourceId: index === 0 ? "enrollment-2026-a" : "enrollment-2026-b",
      displayName: "Integration enrollment " + index,
      parentResourceType: "course_offering",
      parentResourceId: index === 0 ? "course-offering-2026-a" : "course-offering-2026-b",
      status: "active",
      createdBy: "integration-seed",
      createdAt: new Date(),
      updatedAt: new Date()
    })));

    const inject = (method, url, tenantId, payload, credential) =>
      app.getHttpAdapter().getInstance().inject({
        method,
        url,
        headers: headers(tenantId, credential),
        ...(payload === undefined ? {} : { payload })
      });


    const offeringA = "course-offering-2026-a";
    const offeringB = "course-offering-2026-b";
    const discoveredA = await inject("GET", "/academic/gradebook/offerings", tenantIds[0]);
    const discoveredB = await inject("GET", "/academic/gradebook/offerings", tenantIds[1]);
    assert.equal(discoveredA.statusCode, 200);
    assert.equal(discoveredB.statusCode, 200);
    assert.deepEqual(discoveredA.json().items.map(item => item.courseOfferingId), [offeringA]);
    assert.deepEqual(discoveredB.json().items.map(item => item.courseOfferingId), [offeringB]);
    assert.equal(discoveredA.json().items[0].tenantId, undefined);

    const createA = await inject("POST", "/academic/gradebook/offerings/" + offeringA + "/assessments",
      tenantIds[0], { name: "Coursework", maxScore: 100, weightPercentage: 100 });
    assert.equal(createA.statusCode, 201);
    const assessmentA = createA.json();
    assert.equal(assessmentA.tenantId, tenantIds[0]);
    assert.equal(assessmentA.status, "draft");

    const createB = await inject("POST", "/academic/gradebook/offerings/" + offeringB + "/assessments",
      tenantIds[1], { name: "Coursework", maxScore: 100, weightPercentage: 100 });
    assert.equal(createB.statusCode, 201);
    const assessmentB = createB.json();
    assert.equal(assessmentB.tenantId, tenantIds[1]);
    assert.notEqual(assessmentA._id, assessmentB._id);

    const listA = await inject("GET", "/academic/gradebook/offerings/" + offeringA + "/assessments", tenantIds[0]);
    const listB = await inject("GET", "/academic/gradebook/offerings/" + offeringB + "/assessments", tenantIds[1]);
    assert.equal(listA.statusCode, 200);
    assert.equal(listB.statusCode, 200);
    assert.deepEqual(listA.json().items.map(item => item._id), [assessmentA._id]);
    assert.deepEqual(listB.json().items.map(item => item._id), [assessmentB._id]);

    const crossTenantOpen = await inject("POST",
      "/academic/gradebook/offerings/" + offeringB + "/assessments/" + assessmentB._id + "/open", tenantIds[0]);
    assert.equal(crossTenantOpen.statusCode, 404);

    const ownOpen = await inject("POST",
      "/academic/gradebook/offerings/" + offeringA + "/assessments/" + assessmentA._id + "/open", tenantIds[0]);
    assert.equal(ownOpen.statusCode, 201);
    assert.deepEqual(ownOpen.json(), { assessmentId: assessmentA._id, status: "open" });

    const finalList = await inject("GET", "/academic/gradebook/offerings/" + offeringA + "/assessments", tenantIds[0]);
    assert.equal(finalList.json().items[0].status, "open");

    const scoreEntriesPath = "/academic/gradebook/offerings/" + offeringA +
      "/assessments/" + assessmentA._id + "/entries";
    const initialScores = await inject("GET", scoreEntriesPath, tenantIds[0]);
    assert.equal(initialScores.statusCode, 200);
    assert.equal(initialScores.json().maxScore, 100);
    assert.deepEqual(initialScores.json().items, [{
      enrollmentId: "enrollment-2026-a", score: null, revision: 0, status: "empty"
    }]);

    const incompleteSubmission = await inject("POST",
      "/academic/gradebook/offerings/" + offeringA + "/assessments/" + assessmentA._id + "/submit", tenantIds[0]);
    assert.equal(incompleteSubmission.statusCode, 409);

    const enrollmentScorePath = scoreEntriesPath + "/enrollment-2026-a";
    const savedScore = await inject("PUT", enrollmentScorePath, tenantIds[0], {
      score: 88.5, expectedRevision: 0
    });
    assert.equal(savedScore.statusCode, 200);
    assert.equal(savedScore.json().score, 88.5);
    assert.equal(savedScore.json().revision, 1);
    assert.equal(savedScore.json().status, "draft");

    const overMaximum = await inject("PUT", enrollmentScorePath, tenantIds[0], {
      score: 100.01, expectedRevision: 1
    });
    assert.equal(overMaximum.statusCode, 400);

    const concurrentSaves = await Promise.all([
      inject("PUT", enrollmentScorePath, tenantIds[0], { score: 91, expectedRevision: 1 }),
      inject("PUT", enrollmentScorePath, tenantIds[0], { score: 92, expectedRevision: 1 })
    ]);
    assert.deepEqual(concurrentSaves.map(response => response.statusCode).sort(), [200, 409]);
    const persistedScores = await inject("GET", scoreEntriesPath, tenantIds[0]);
    assert.equal(persistedScores.statusCode, 200);
    assert.equal(persistedScores.json().items[0].revision, 2);
    assert.ok([91, 92].includes(persistedScores.json().items[0].score));

    const submitted = await inject("POST",
      "/academic/gradebook/offerings/" + offeringA + "/assessments/" + assessmentA._id + "/submit", tenantIds[0]);
    assert.equal(submitted.statusCode, 201);
    assert.deepEqual(
      { assessmentId: submitted.json().assessmentId, status: submitted.json().status, submittedCount: submitted.json().submittedCount },
      { assessmentId: assessmentA._id, status: "submitted", submittedCount: 1 }
    );

    const lockedScoreWrite = await inject("PUT", enrollmentScorePath, tenantIds[0], {
      score: 95, expectedRevision: 2
    });
    assert.equal(lockedScoreWrite.statusCode, 409);

    const submittedRegister = await inject("GET", "/academic/gradebook/offerings/" + offeringA + "/assessments", tenantIds[0]);
    assert.equal(submittedRegister.json().items[0].status, "submitted");

    const moderationPath = "/academic/gradebook/offerings/" + offeringA +
      "/assessments/" + assessmentA._id + "/moderate";
    const selfModeration = await inject("POST", moderationPath, tenantIds[0], {
      decision: "approve",
      expectedUpdatedAt: submittedRegister.json().items[0].updatedAt
    });
    assert.equal(selfModeration.statusCode, 409);

    const returned = await inject("POST", moderationPath, tenantIds[0], {
      decision: "return",
      expectedUpdatedAt: submittedRegister.json().items[0].updatedAt,
      note: "Please attach the missing assessment evidence."
    }, "gradebook-independent-moderator");
    assert.equal(returned.statusCode, 201);
    assert.equal(returned.json().status, "rejected");

    const rejectedRegister = await inject("GET", "/academic/gradebook/offerings/" + offeringA + "/assessments", tenantIds[0]);
    const reopenPath = "/academic/gradebook/offerings/" + offeringA +
      "/assessments/" + assessmentA._id + "/reopen";
    const reopened = await inject("POST", reopenPath, tenantIds[0], {
      reason: "The requested evidence has now been attached.",
      expectedUpdatedAt: rejectedRegister.json().items[0].updatedAt
    });
    assert.equal(reopened.statusCode, 201);
    assert.equal(reopened.json().status, "open");

    const correctedScore = await inject("PUT", enrollmentScorePath, tenantIds[0], {
      score: 94, expectedRevision: 2
    });
    assert.equal(correctedScore.statusCode, 200);
    assert.equal(correctedScore.json().revision, 3);

    const resubmitted = await inject("POST",
      "/academic/gradebook/offerings/" + offeringA + "/assessments/" + assessmentA._id + "/submit", tenantIds[0]);
    assert.equal(resubmitted.statusCode, 201);
    const resubmittedRegister = await inject("GET", "/academic/gradebook/offerings/" + offeringA + "/assessments", tenantIds[0]);

    const approved = await inject("POST", moderationPath, tenantIds[0], {
      decision: "approve",
      expectedUpdatedAt: resubmittedRegister.json().items[0].updatedAt,
      note: "Independent review completed."
    }, "gradebook-independent-moderator");
    assert.equal(approved.statusCode, 201);
    assert.equal(approved.json().status, "approved");

    const historyPath = "/academic/gradebook/offerings/" + offeringA +
      "/assessments/" + assessmentA._id + "/moderation-history";
    const history = await inject("GET", historyPath, tenantIds[0], undefined, "gradebook-independent-moderator");
    assert.equal(history.statusCode, 200);
    assert.equal(history.json().items.length, 3);
    assert.deepEqual(history.json().items.map(item => item.decision), ["returned", "reopened", "approved"]);
    assert.equal(history.json().items.some(item => item.tenantId !== undefined), false);

    const crossTenantHistory = await inject("GET", historyPath, tenantIds[1], undefined, "gradebook-independent-moderator");
    assert.equal(crossTenantHistory.statusCode, 404);

    const crossTenantScores = await inject("GET", scoreEntriesPath, tenantIds[1]);
    assert.equal(crossTenantScores.statusCode, 404);

    const schemePath = "/academic/gradebook/grading-schemes";
    const schemeInput = {
      code: "UG-2026",
      name: "Undergraduate 2026",
      bands: [
        { minimumBasisPoints: 0, maximumBasisPoints: 5000, grade: "F", gradePoint: 0 },
        { minimumBasisPoints: 5000, maximumBasisPoints: 6000, grade: "D", gradePoint: 1 },
        { minimumBasisPoints: 6000, maximumBasisPoints: 7000, grade: "C", gradePoint: 2 },
        { minimumBasisPoints: 7000, maximumBasisPoints: 8000, grade: "B", gradePoint: 3 },
        { minimumBasisPoints: 8000, maximumBasisPoints: 10000, grade: "A", gradePoint: 4 }
      ]
    };
    const invalidScheme = await inject("POST", schemePath, tenantIds[0], {
      ...schemeInput, bands: [{ minimumBasisPoints: 0, maximumBasisPoints: 4000, grade: "F", gradePoint: 0 },
        { minimumBasisPoints: 5000, maximumBasisPoints: 10000, grade: "A", gradePoint: 4 }]
    });
    assert.equal(invalidScheme.statusCode, 400);

    const createdScheme = await inject("POST", schemePath, tenantIds[0], schemeInput);
    assert.equal(createdScheme.statusCode, 201);
    assert.equal(createdScheme.json().status, "draft");
    assert.equal(createdScheme.json().version, 1);
    assert.equal(createdScheme.json().tenantId, undefined);

    const activeScheme = await inject("POST", schemePath + "/" + createdScheme.json()._id + "/activate", tenantIds[0], {
      effectiveFrom: "2026-12-12T00:00:00.000Z"
    });
    assert.equal(activeScheme.statusCode, 201);
    assert.equal(activeScheme.json().status, "active");

    const secondVersion = await inject("POST", schemePath, tenantIds[0], schemeInput);
    assert.equal(secondVersion.statusCode, 201);
    assert.equal(secondVersion.json().version, 2);
    const prematureActivation = await inject("POST", schemePath + "/" + secondVersion.json()._id + "/activate", tenantIds[0], {
      effectiveFrom: "2027-01-01T00:00:00.000Z"
    });
    assert.equal(prematureActivation.statusCode, 409);

    const staleRetirement = await inject("POST", schemePath + "/" + createdScheme.json()._id + "/retire", tenantIds[0], {
      reason: "Retire this obsolete grade scale.", expectedUpdatedAt: "2026-12-01T00:00:00.000Z"
    });
    assert.equal(staleRetirement.statusCode, 409);
    const schemeRegister = await inject("GET", schemePath, tenantIds[0]);
    assert.equal(schemeRegister.statusCode, 200);
    const activeRevision = schemeRegister.json().items.find(item => item._id === createdScheme.json()._id).updatedAt;
    const retiredScheme = await inject("POST", schemePath + "/" + createdScheme.json()._id + "/retire", tenantIds[0], {
      reason: "Retire this grade scale before activating its replacement.", expectedUpdatedAt: activeRevision
    });
    assert.equal(retiredScheme.statusCode, 201);
    assert.equal(retiredScheme.json().status, "retired");

    const activatedSecond = await inject("POST", schemePath + "/" + secondVersion.json()._id + "/activate", tenantIds[0], {
      effectiveFrom: "2027-01-01T00:00:00.000Z"
    });
    assert.equal(activatedSecond.statusCode, 201);
    const tenantSchemes = await inject("GET", schemePath, tenantIds[1]);
    assert.equal(tenantSchemes.statusCode, 200);
    assert.equal(tenantSchemes.json().items.length, 0);

  } finally {
    if (mongo?.isConnected) {
      try { await mongo.db.dropDatabase(); } catch {}
    }
    if (app) await app.close();
    if (previousUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previousUri;
    if (previousDatabase === undefined) delete process.env.MONGODB_DATABASE;
    else process.env.MONGODB_DATABASE = previousDatabase;
  }
});
