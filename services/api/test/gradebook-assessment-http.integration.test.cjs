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
  "academic.gradebook.results.publish",
  "academic.gradebook.course-results.read",
  "academic.gradebook.grading-scheme.read",
  "academic.gradebook.grading-scheme.create",
  "academic.gradebook.grading-scheme.activate",
  "academic.gradebook.grading-scheme.retire",
  "academic.gradebook.course-results.snapshot.create",
  "academic.gradebook.course-results.snapshot.read",
  "academic.gradebook.course-results.release",
  "academic.gradebook.course-results.supersede",
  "academic.gradebook.course-results.released.read",
  "academic.records.student-identity.read",
  "academic.records.student-identity.link",
  "academic.records.student-identity.revoke",
  "academic.records.student-released-results.read",
  "academic.records.student-result-history.read",
  "academic.gradebook.course-results.revoke",
  "academic.course.create",
  "academic.course.read",
  "academic.course.update",
  "academic.course.activate",
  "academic.course.archive",
  "academic.course-offering.create",
  "academic.course-offering.read",
  "academic.course-offering.update",
  "academic.course-offering.activate",
  "academic.course-offering.close",
  "academic.course-offering.complete",
  "academic.course-offering.cancel",
  "academic.program.read",
  "academic.program.create",
  "academic.program.update",
  "academic.program.activate",
  "academic.program.archive",
  "academic.curriculum.read",
  "academic.curriculum.create",
  "academic.curriculum.update",
  "academic.curriculum.publish",
  "academic.curriculum.retire",
  "academic.calendar.read",
  "academic.calendar.term.complete",
  "academic.organization.read",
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
          if (!["gradebook-tenant-integration-user", "gradebook-independent-moderator", "gradebook-student-user"].includes(credential)) return null;
          if (!tenantIds.includes(tenantHint)) return null;
          return {
            subjectId: credential === "gradebook-independent-moderator" ? "gradebook-independent-moderator-subject" : credential === "gradebook-student-user" ? "gradebook-student-subject" : "gradebook-tenant-integration-subject",
            tenantIds,
            activeTenantId: tenantHint,
            roles: credential === "gradebook-student-user" ? ["student"] : ["lecturer"],
            permissions: credential === "gradebook-student-user" ? ["academic.records.student-released-results.self.read"] : permissions,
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
      ...(index === 0 ? { studentResourceId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" } : {}),
      parentResourceType: "course_offering",
      parentResourceId: index === 0 ? "course-offering-2026-a" : "course-offering-2026-b",
      status: "active",
      createdBy: "integration-seed",
      createdAt: new Date(),
      updatedAt: new Date()
    })));
    await mongo.db.collection("tenant_resource_registry").insertOne({
      _id: "gradebook-student-record-a",
      tenantId: tenantIds[0],
      resourceType: "student",
      resourceId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      displayName: "Integration student",
      status: "active",
      createdBy: "integration-seed",
      createdAt: new Date(),
      updatedAt: new Date()
    });
    await mongo.db.collection("tenant_memberships").insertOne({
      tenantId: tenantIds[0],
      subjectId: "gradebook-student-subject",
      status: "active",
      roles: ["student"],
      permissions: ["academic.records.student-released-results.self.read"],
      createdAt: new Date(),
      updatedAt: new Date()
    });
    const academicCalendarId = "calendar-course-offering-2027";
    const academicCalendarUpdatedAt = new Date("2026-12-01T10:00:00.000Z");
    await mongo.db.collection("academic_calendars").insertOne({
      _id: academicCalendarId,
      tenantId: tenantIds[0],
      academicYearCode: "2027",
      name: "Academic Year 2027",
      timezone: "UTC",
      startDate: new Date("2027-01-01T00:00:00.000Z"),
      endDate: new Date("2027-12-31T23:59:59.000Z"),
      status: "published",
      terms: [{
        code: "T1",
        name: "Term One",
        startDate: new Date("2027-01-01T00:00:00.000Z"),
        endDate: new Date("2027-06-30T23:59:59.000Z"),
        status: "active"
      }],
      createdBy: "integration-seed",
      updatedBy: "integration-seed",
      createdAt: academicCalendarUpdatedAt,
      updatedAt: academicCalendarUpdatedAt,
      publishedAt: academicCalendarUpdatedAt
    });
    await mongo.db.collection("academic_organizations").insertOne({
      _id: "department-course-offering-a",
      tenantId: tenantIds[0],
      code: "SCI",
      name: "Faculty of Science",
      type: "department",
      parentId: null,
      ancestorIds: [],
      depth: 0,
      status: "active",
      createdBy: "integration-seed",
      updatedBy: "integration-seed",
      createdAt: new Date(),
      updatedAt: new Date()
    });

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


    const schemesPathA = "/academic/gradebook/offerings/" + offeringA + "/grading-schemes";
    const schemesPathB = "/academic/gradebook/offerings/" + offeringB + "/grading-schemes";
    const schemeBands = [
      { grade: "F", minimumPercentage: 0, gradePoint: 0 },
      { grade: "C", minimumPercentage: 50, gradePoint: 2 },
      { grade: "A", minimumPercentage: 80, gradePoint: 4 }
    ];
    const invalidScheme = await inject("POST", schemesPathA, tenantIds[0], {
      name: "Invalid scale", bands: [{ grade: "A", minimumPercentage: 20, gradePoint: 4 }]
    });
    assert.equal(invalidScheme.statusCode, 400);
    const createdScheme = await inject("POST", schemesPathA, tenantIds[0], {
      name: "Undergraduate scale", bands: schemeBands
    });
    assert.equal(createdScheme.statusCode, 201);
    assert.equal(createdScheme.json().version, 1);
    assert.equal(createdScheme.json().status, "draft");
    assert.equal(createdScheme.json().tenantId, undefined);
    const crossTenantSchemes = await inject("GET", schemesPathB, tenantIds[0]);
    assert.equal(crossTenantSchemes.statusCode, 404);
    const listSchemes = await inject("GET", schemesPathA, tenantIds[0]);
    assert.equal(listSchemes.statusCode, 200);
    assert.equal(listSchemes.json().items[0].gradingSchemeId, createdScheme.json().gradingSchemeId);
    assert.equal(listSchemes.json().items[0].status, "draft");
    const activateSchemePath = schemesPathA + "/" + createdScheme.json().gradingSchemeId + "/activate";
    const activatedScheme = await inject("POST", activateSchemePath, tenantIds[0]);
    assert.equal(activatedScheme.statusCode, 201);
    assert.equal(activatedScheme.json().status, "active");
    const secondScheme = await inject("POST", schemesPathA, tenantIds[0], {
      name: "Revised scale", bands: schemeBands
    });
    assert.equal(secondScheme.statusCode, 201);
    assert.equal(secondScheme.json().version, 2);
    const activateSecondPath = schemesPathA + "/" + secondScheme.json().gradingSchemeId + "/activate";
    assert.equal((await inject("POST", activateSecondPath, tenantIds[0])).statusCode, 201);
    const versionsAfterSwitch = await inject("GET", schemesPathA, tenantIds[0]);
    assert.deepEqual(versionsAfterSwitch.json().items.map(item => item.status), ["active", "retired"]);
    const retireSecondPath = schemesPathA + "/" + secondScheme.json().gradingSchemeId + "/retire";
    assert.equal((await inject("POST", retireSecondPath, tenantIds[0])).statusCode, 201);
    const finalSchemes = await inject("GET", schemesPathA, tenantIds[0]);
    assert.deepEqual(finalSchemes.json().items.map(item => item.status), ["retired", "retired"]);
    const mappingScheme = await inject("POST", schemesPathA, tenantIds[0], {
      name: "Result mapping scale", bands: schemeBands
    });
    assert.equal(mappingScheme.statusCode, 201);
    assert.equal(mappingScheme.json().version, 3);
    const activateMappingScheme = await inject("POST",
      schemesPathA + "/" + mappingScheme.json().gradingSchemeId + "/activate", tenantIds[0]);
    assert.equal(activateMappingScheme.statusCode, 201);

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

    const publishPath = "/academic/gradebook/offerings/" + offeringA +
      "/assessments/" + assessmentA._id + "/publish";
    const published = await inject("POST", publishPath, tenantIds[0]);
    assert.equal(published.statusCode, 201);
    assert.equal(published.json().status, "published");

    const courseResultsPath = "/academic/gradebook/offerings/" + offeringA + "/results";
    const courseResults = await inject("GET", courseResultsPath, tenantIds[0]);
    assert.equal(courseResults.statusCode, 200);
    assert.equal(courseResults.json().assessmentCount, 1);
    assert.deepEqual(courseResults.json().items, [{
      enrollmentId: "enrollment-2026-a",
      weightedPercentage: 94,
      grade: "A",
      gradePoint: 4
    }]);
    assert.deepEqual(courseResults.json().gradingScheme, {
      gradingSchemeId: mappingScheme.json().gradingSchemeId,
      version: 3,
      name: "Result mapping scale",
      bands: schemeBands
    });
    assert.equal(courseResults.json().items[0].studentResourceId, undefined);
    const crossTenantResults = await inject("GET", courseResultsPath, tenantIds[1]);
    assert.equal(crossTenantResults.statusCode, 404);
    const snapshotsPath = "/academic/gradebook/offerings/" + offeringA + "/results/snapshots";
    const snapshotOne = await inject("POST", snapshotsPath, tenantIds[0]);
    assert.equal(snapshotOne.statusCode, 201);
    assert.match(snapshotOne.json().sourceHash, /^[a-f0-9]{64}$/);
    assert.equal(snapshotOne.json().tenantId, undefined);
    assert.equal(snapshotOne.json().items[0].grade, "A");
    assert.equal(snapshotOne.json().gradingScheme.version, 3);
    const snapshotTwo = await inject("POST", snapshotsPath, tenantIds[0]);
    assert.equal(snapshotTwo.statusCode, 201);
    assert.notEqual(snapshotTwo.json().snapshotId, snapshotOne.json().snapshotId);

    const identityLinkPath = "/academic/gradebook/students/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/identity-links";
    const accountLinksPath = "/academic/gradebook/offerings/" + offeringA + "/student-account-links";
    const unlinkedAccounts = await inject("GET", accountLinksPath, tenantIds[0]);
    assert.equal(unlinkedAccounts.statusCode, 200);
    assert.equal(unlinkedAccounts.json().courseOfferingId, offeringA);
    assert.deepEqual(unlinkedAccounts.json().items, [{
      enrollmentId: "enrollment-2026-a",
      studentResourceId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      subjectId: null,
      status: "UNLINKED"
    }]);
    const deniedAccountLinks = await inject("GET", accountLinksPath, tenantIds[0], undefined, "gradebook-student-user");
    assert.equal(deniedAccountLinks.statusCode, 403);
    const crossTenantAccountLinks = await inject("GET", accountLinksPath, tenantIds[1]);
    assert.equal(crossTenantAccountLinks.statusCode, 404);
    const releaseBeforeIdentityLink = await inject("POST", snapshotsPath + "/" + snapshotOne.json().snapshotId + "/release",
      tenantIds[0], {
        reason: "Registrar attempted release before identity linking.",
        idempotencyKey: "55555555-5555-4555-8555-555555555555"
      }, "gradebook-independent-moderator");
    assert.equal(releaseBeforeIdentityLink.statusCode, 409);
    const linkedIdentity = await inject("POST", identityLinkPath, tenantIds[0], {
      subjectId: "gradebook-student-subject"
    }, "gradebook-independent-moderator");
    assert.equal(linkedIdentity.statusCode, 201);
    assert.equal(linkedIdentity.json().status, "ACTIVE");
    const activeAccounts = await inject("GET", accountLinksPath, tenantIds[0]);
    assert.equal(activeAccounts.statusCode, 200);
    assert.equal(activeAccounts.json().items[0].status, "ACTIVE");
    assert.equal(activeAccounts.json().items[0].subjectId, "gradebook-student-subject");
    assert.equal(activeAccounts.json().items[0].tenantId, undefined);
    await mongo.db.collection("tenant_memberships").updateOne(
      { tenantId: tenantIds[0], subjectId: "gradebook-student-subject" },
      { $set: { status: "suspended" } }
    );
    const inactiveMembership = await inject("GET", accountLinksPath, tenantIds[0]);
    assert.equal(inactiveMembership.statusCode, 200);
    assert.equal(inactiveMembership.json().items[0].status, "INVALID");
    await mongo.db.collection("tenant_memberships").updateOne(
      { tenantId: tenantIds[0], subjectId: "gradebook-student-subject" },
      { $set: { status: "active" } }
    );
    const revokedIdentity = await inject("POST", identityLinkPath + "/revoke", tenantIds[0], {
      subjectId: "gradebook-student-subject",
      reason: "Registrar corrected the account-to-student association."
    }, "gradebook-independent-moderator");
    assert.equal(revokedIdentity.statusCode, 201);
    assert.equal(revokedIdentity.json().status, "REVOKED");
    const afterIdentityRevocation = await inject("GET", accountLinksPath, tenantIds[0]);
    assert.equal(afterIdentityRevocation.statusCode, 200);
    assert.equal(afterIdentityRevocation.json().items[0].status, "UNLINKED");
    const relinkedIdentity = await inject("POST", identityLinkPath, tenantIds[0], {
      subjectId: "gradebook-student-subject"
    }, "gradebook-independent-moderator");
    assert.equal(relinkedIdentity.statusCode, 201);

    const releaseOnePath = snapshotsPath + "/" + snapshotOne.json().snapshotId + "/release";
    const releaseOneBody = {
      reason: "Registrar approved the final course result snapshot.",
      idempotencyKey: "11111111-1111-4111-8111-111111111111"
    };
    const selfApprovalDenied = await inject("POST", releaseOnePath, tenantIds[0], releaseOneBody);
    assert.equal(selfApprovalDenied.statusCode, 403);
    const releaseOne = await inject("POST", releaseOnePath, tenantIds[0], releaseOneBody, "gradebook-independent-moderator");
    assert.equal(releaseOne.statusCode, 201);
    assert.equal(releaseOne.json().eventType, "RELEASE");
    assert.equal(releaseOne.json().tenantId, undefined);
    assert.equal(releaseOne.json()._id, undefined);
    const idempotentRelease = await inject("POST", releaseOnePath, tenantIds[0], releaseOneBody, "gradebook-independent-moderator");
    assert.equal(idempotentRelease.statusCode, 201);
    assert.equal(idempotentRelease.json().releaseEventId, releaseOne.json().releaseEventId);
    const conflictingIdempotency = await inject("POST", releaseOnePath, tenantIds[0], {
      ...releaseOneBody, reason: "A different decision using the same key."
    }, "gradebook-independent-moderator");
    assert.equal(conflictingIdempotency.statusCode, 409);

    const releasedStatePath = "/academic/gradebook/offerings/" + offeringA + "/results/released";
    const currentReleaseOne = await inject("GET", releasedStatePath, tenantIds[0], undefined, "gradebook-independent-moderator");
    assert.equal(currentReleaseOne.statusCode, 200);
    assert.equal(currentReleaseOne.json().status, "RELEASED");
    assert.equal(currentReleaseOne.json().snapshot.snapshotId, snapshotOne.json().snapshotId);

    const releaseHistoryPath = "/academic/gradebook/offerings/" + offeringA + "/results/release-history";
    const releaseAuditOne = await inject("GET", releaseHistoryPath, tenantIds[0], undefined, "gradebook-independent-moderator");
    assert.equal(releaseAuditOne.statusCode, 200);
    assert.equal(releaseAuditOne.json().items.length, 1);
    assert.equal(releaseAuditOne.json().items[0].eventType, "RELEASE");
    assert.equal(releaseAuditOne.json().items[0].tenantId, undefined);

    const crossTenantRelease = await inject("POST",
      "/academic/gradebook/offerings/course-offering-2026-b/results/snapshots/" + snapshotOne.json().snapshotId + "/release",
      tenantIds[1], { ...releaseOneBody, idempotencyKey: "22222222-2222-4222-8222-222222222222" },
      "gradebook-independent-moderator");
    assert.equal(crossTenantRelease.statusCode, 404);

    const studentHistoryPath = "/academic/gradebook/me/released-result-history";
    const studentHistoryOne = await inject("GET", studentHistoryPath, tenantIds[0], undefined, "gradebook-student-user");
    assert.equal(studentHistoryOne.statusCode, 200);
    assert.equal(studentHistoryOne.json().items.length, 1);
    assert.equal(studentHistoryOne.json().items[0].snapshotId, snapshotOne.json().snapshotId);
    assert.equal(studentHistoryOne.json().items[0].items.length, 1);
    assert.equal(studentHistoryOne.json().items[0].items[0].enrollmentId, "enrollment-2026-a");
    assert.equal(studentHistoryOne.json().items[0].release.releaseEventId, releaseOne.json().releaseEventId);
    assert.equal(studentHistoryOne.json().items[0].studentResourceId, undefined);
    const crossTenantStudentHistory = await inject("GET", studentHistoryPath, tenantIds[1], undefined, "gradebook-student-user");
    assert.equal(crossTenantStudentHistory.statusCode, 403);
    const unlinkedMembershipHistory = await inject("GET", studentHistoryPath, tenantIds[0]);
    assert.equal(unlinkedMembershipHistory.statusCode, 403);

    const releaseTwoPath = snapshotsPath + "/" + snapshotTwo.json().snapshotId + "/supersede";
    const releaseTwo = await inject("POST", releaseTwoPath, tenantIds[0], {
      reason: "Registrar approved a corrected result snapshot.",
      idempotencyKey: "33333333-3333-4333-8333-333333333333"
    }, "gradebook-independent-moderator");
    assert.equal(releaseTwo.statusCode, 201);
    assert.equal(releaseTwo.json().eventType, "SUPERSEDE");
    const releaseAuditTwo = await inject("GET", releaseHistoryPath, tenantIds[0], undefined, "gradebook-independent-moderator");
    assert.equal(releaseAuditTwo.statusCode, 200);
    assert.equal(releaseAuditTwo.json().items.length, 2);
    assert.deepEqual(releaseAuditTwo.json().items.map(item => item.eventType), ["SUPERSEDE", "RELEASE"]);
    assert.equal(releaseAuditTwo.json().items[0].previousReleaseEventId, releaseOne.json().releaseEventId);
    const studentHistoryTwo = await inject("GET", studentHistoryPath, tenantIds[0], undefined, "gradebook-student-user");
    assert.equal(studentHistoryTwo.statusCode, 200);
    assert.equal(studentHistoryTwo.json().items.length, 1);
    assert.equal(studentHistoryTwo.json().items[0].snapshotId, snapshotTwo.json().snapshotId);

    const revokePath = snapshotsPath + "/" + snapshotTwo.json().snapshotId + "/revoke";
    const revoked = await inject("POST", revokePath, tenantIds[0], {
      reason: "Registrar revoked this result after a formal correction review.",
      idempotencyKey: "44444444-4444-4444-8444-444444444444"
    }, "gradebook-independent-moderator");
    assert.equal(revoked.statusCode, 201);
    assert.equal(revoked.json().eventType, "REVOKE");
    const currentRevokedState = await inject("GET", releasedStatePath, tenantIds[0], undefined, "gradebook-independent-moderator");
    assert.equal(currentRevokedState.statusCode, 200);
    assert.equal(currentRevokedState.json().status, "REVOKED");
    const releaseAuditAfterRevoke = await inject("GET", releaseHistoryPath, tenantIds[0], undefined, "gradebook-independent-moderator");
    assert.equal(releaseAuditAfterRevoke.statusCode, 200);
    assert.deepEqual(releaseAuditAfterRevoke.json().items.map(item => item.eventType), ["REVOKE", "SUPERSEDE", "RELEASE"]);
    const studentHistoryAfterRevoke = await inject("GET", studentHistoryPath, tenantIds[0], undefined, "gradebook-student-user");
    assert.equal(studentHistoryAfterRevoke.statusCode, 200);
    assert.equal(studentHistoryAfterRevoke.json().items.length, 0);

    const snapshotHistory = await inject("GET", snapshotsPath, tenantIds[0]);
    assert.equal(snapshotHistory.statusCode, 200);
    assert.equal(snapshotHistory.json().items.length, 2);
    assert.equal(snapshotHistory.json().limit, 50);
    assert.equal(snapshotHistory.json().hasMore, false);
    assert.equal(snapshotHistory.json().nextCursor, null);
    assert.equal(snapshotHistory.json().items.every(item => /^[a-f0-9]{64}$/.test(item.sourceHash)), true);
    assert.equal(snapshotHistory.json().items.some(item => item.tenantId !== undefined), false);
    const crossTenantSnapshots = await inject("GET", snapshotsPath, tenantIds[1]);
    assert.equal(crossTenantSnapshots.statusCode, 404);
    await mongo.db.collection("academic_gradebook_result_snapshots").updateOne(
      { snapshotId: snapshotOne.json().snapshotId, tenantId: tenantIds[0] },
      { $set: { "items.0.weightedPercentage": 95 } }
    );
    const tamperedSnapshotHistory = await inject("GET", snapshotsPath, tenantIds[0]);
    assert.equal(tamperedSnapshotHistory.statusCode, 503);
    await mongo.db.collection("academic_gradebook_grading_schemes").updateOne(
      { _id: mappingScheme.json().gradingSchemeId, tenantId: tenantIds[0] },
      { $set: { bands: [{ grade: "F", minimumPercentage: 5, gradePoint: 0 }, { grade: "A", minimumPercentage: 80, gradePoint: 4 }] } }
    );
    const invalidStoredSchemeResults = await inject("GET", courseResultsPath, tenantIds[0]);
    assert.equal(invalidStoredSchemeResults.statusCode, 409);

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

    const organizationsAvailable = await inject("GET", "/academic/organizations?status=active", tenantIds[0]);
    assert.equal(organizationsAvailable.statusCode, 200);
    assert.ok(organizationsAvailable.json().some(item => item._id === "department-course-offering-a"));

    const courseCreated = await inject("POST", "/academic/courses", tenantIds[0], {
      code: "CS101",
      title: "Introduction to Computing",
      credits: 3,
      departmentId: "department-course-offering-a"
    });
    assert.equal(courseCreated.statusCode, 201);
    assert.equal(courseCreated.json().status, "draft");
    assert.equal(courseCreated.json().tenantId, tenantIds[0]);
    const courseActivated = await inject("POST",
      "/academic/courses/" + courseCreated.json()._id + "/activate", tenantIds[0], {
        expectedUpdatedAt: courseCreated.json().updatedAt
      });
    assert.equal(courseActivated.statusCode, 201);
    assert.equal(courseActivated.json().status, "active");
    const courseList = await inject("GET", "/academic/courses?status=all&limit=100", tenantIds[0]);
    assert.equal(courseList.statusCode, 200);
    assert.ok(courseList.json().items.some(item => item._id === courseCreated.json()._id));
    const crossTenantCourseList = await inject("GET", "/academic/courses?status=all&limit=100", tenantIds[1]);
    assert.equal(crossTenantCourseList.statusCode, 200);
    assert.equal(crossTenantCourseList.json().items.length, 0);

    const programCreated = await inject("POST", "/academic/programs", tenantIds[0], {
      code: "BSC-COMP",
      name: "Bachelor of Computing",
      departmentId: "department-course-offering-a",
      awardLevel: "bachelor",
      durationTerms: 6
    });
    assert.equal(programCreated.statusCode, 201);
    assert.equal(programCreated.json().status, "draft");
    assert.equal(programCreated.json().tenantId, tenantIds[0]);
    const programUpdated = await inject("PATCH", "/academic/programs/" + programCreated.json()._id, tenantIds[0], {
      code: "BSC-COMP",
      name: "Bachelor of Computing and Information Systems",
      departmentId: "department-course-offering-a",
      awardLevel: "bachelor",
      durationTerms: 6,
      expectedUpdatedAt: programCreated.json().updatedAt
    });
    assert.equal(programUpdated.statusCode, 200);
    const programActivated = await inject("POST", "/academic/programs/" + programCreated.json()._id + "/activate", tenantIds[0], {
      expectedUpdatedAt: programUpdated.json().updatedAt
    });
    assert.equal(programActivated.statusCode, 201);
    assert.equal(programActivated.json().status, "active");
    const deniedPrograms = await inject("GET", "/academic/programs", tenantIds[0], undefined, "gradebook-student-user");
    assert.equal(deniedPrograms.statusCode, 403);
    const crossTenantPrograms = await inject("GET", "/academic/programs?status=all&limit=100", tenantIds[1]);
    assert.equal(crossTenantPrograms.statusCode, 200);
    assert.equal(crossTenantPrograms.json().items.length, 0);

    const curriculumPath = "/academic/programs/" + programCreated.json()._id + "/curricula";
    const curriculumCreated = await inject("POST", curriculumPath, tenantIds[0], {
      name: "Computing curriculum 2027",
      calendarId: academicCalendarId,
      termCode: "T1",
      requirements: [{ courseId: courseCreated.json()._id, requirementType: "required", termSequence: 1 }]
    });
    assert.equal(curriculumCreated.statusCode, 201);
    assert.equal(curriculumCreated.json().version, 1);
    assert.equal(curriculumCreated.json().status, "draft");
    assert.equal(curriculumCreated.json().totalCredits, 3);
    assert.equal(curriculumCreated.json().requirements[0].courseCode, "CS101");
    const curriculumUpdated = await inject("PATCH", curriculumPath + "/" + curriculumCreated.json()._id, tenantIds[0], {
      name: "Computing curriculum 2027 revised",
      calendarId: academicCalendarId,
      termCode: "T1",
      requirements: [{ courseId: courseCreated.json()._id, requirementType: "required", termSequence: 1 }],
      expectedUpdatedAt: curriculumCreated.json().updatedAt
    });
    assert.equal(curriculumUpdated.statusCode, 200);
    const curriculumPublished = await inject("POST", curriculumPath + "/" + curriculumCreated.json()._id + "/publish", tenantIds[0], {
      expectedUpdatedAt: curriculumUpdated.json().updatedAt
    });
    assert.equal(curriculumPublished.statusCode, 201);
    assert.equal(curriculumPublished.json().status, "published");
    const curriculumList = await inject("GET", curriculumPath + "?status=all&limit=100", tenantIds[0]);
    assert.equal(curriculumList.statusCode, 200);
    assert.equal(curriculumList.json().items.length, 1);
    const replacementCurriculum = await inject("POST", curriculumPath, tenantIds[0], {
      name: "Computing curriculum 2028",
      calendarId: academicCalendarId,
      termCode: "T1",
      requirements: [{ courseId: courseCreated.json()._id, requirementType: "elective", termSequence: 2 }]
    });
    assert.equal(replacementCurriculum.statusCode, 201);
    assert.equal(replacementCurriculum.json().version, 2);
    const prematurePublish = await inject("POST", curriculumPath + "/" + replacementCurriculum.json()._id + "/publish", tenantIds[0], {
      expectedUpdatedAt: replacementCurriculum.json().updatedAt
    });
    assert.equal(prematurePublish.statusCode, 409);
    const archiveBlocked = await inject("POST", "/academic/programs/" + programCreated.json()._id + "/archive", tenantIds[0], {
      expectedUpdatedAt: programActivated.json().updatedAt,
      reason: "Attempted archive while a published curriculum remains active."
    });
    assert.equal(archiveBlocked.statusCode, 409);
    const retiredFirstCurriculum = await inject("POST", curriculumPath + "/" + curriculumCreated.json()._id + "/retire", tenantIds[0], {
      expectedUpdatedAt: curriculumPublished.json().updatedAt,
      reason: "Approved replacement curriculum for the next academic intake."
    });
    assert.equal(retiredFirstCurriculum.statusCode, 201);
    const publishedReplacement = await inject("POST", curriculumPath + "/" + replacementCurriculum.json()._id + "/publish", tenantIds[0], {
      expectedUpdatedAt: replacementCurriculum.json().updatedAt
    });
    assert.equal(publishedReplacement.statusCode, 201);
    const retiredReplacement = await inject("POST", curriculumPath + "/" + replacementCurriculum.json()._id + "/retire", tenantIds[0], {
      expectedUpdatedAt: publishedReplacement.json().updatedAt,
      reason: "Program lifecycle acceptance test completed."
    });
    assert.equal(retiredReplacement.statusCode, 201);
    const archivedProgram = await inject("POST", "/academic/programs/" + programCreated.json()._id + "/archive", tenantIds[0], {
      expectedUpdatedAt: programActivated.json().updatedAt,
      reason: "Program lifecycle acceptance test completed."
    });
    assert.equal(archivedProgram.statusCode, 201);
    assert.equal(archivedProgram.json().status, "archived");

    const offeringCreated = await inject("POST", "/academic/course-offerings", tenantIds[0], {
      code: "CS101-2027-T1",
      courseId: courseCreated.json()._id,
      calendarId: academicCalendarId,
      termCode: "T1",
      organizationId: "department-course-offering-a"
    });
    assert.equal(offeringCreated.statusCode, 201);
    assert.equal(offeringCreated.json().status, "draft");
    assert.equal(offeringCreated.json().academicTermId, academicCalendarId + ":T1");
    assert.equal(offeringCreated.json().gradebookGuardRevision, 0);
    const offeringList = await inject("GET", "/academic/course-offerings?status=all&limit=100", tenantIds[0]);
    assert.equal(offeringList.statusCode, 200);
    assert.ok(offeringList.json().items.some(item => item._id === offeringCreated.json()._id));
    const offeringActivated = await inject("POST",
      "/academic/course-offerings/" + offeringCreated.json()._id + "/activate", tenantIds[0], {
        expectedUpdatedAt: offeringCreated.json().updatedAt
      });
    assert.equal(offeringActivated.statusCode, 201);
    assert.equal(offeringActivated.json().status, "active");
    assert.equal(offeringActivated.json().gradebookGuardRevision, 1);
    const gradebookDiscoversOffering = await inject("GET", "/academic/gradebook/offerings", tenantIds[0]);
    assert.equal(gradebookDiscoversOffering.statusCode, 200);
    assert.ok(gradebookDiscoversOffering.json().items.some(item => item.courseOfferingId === offeringCreated.json()._id));

    const draftToCancel = await inject("POST", "/academic/course-offerings", tenantIds[0], {
      code: "CS101-2027-T1-B",
      courseId: courseCreated.json()._id,
      calendarId: academicCalendarId,
      termCode: "T1",
      organizationId: "department-course-offering-a"
    });
    assert.equal(draftToCancel.statusCode, 201);
    const cancelledOffering = await inject("POST",
      "/academic/course-offerings/" + draftToCancel.json()._id + "/cancel", tenantIds[0], {
        expectedUpdatedAt: draftToCancel.json().updatedAt,
        reason: "Registrar withdrew the draft offering before enrolment."
      });
    assert.equal(cancelledOffering.statusCode, 201);
    assert.equal(cancelledOffering.json().status, "cancelled");

    const closedOffering = await inject("POST",
      "/academic/course-offerings/" + offeringCreated.json()._id + "/close", tenantIds[0], {
        expectedUpdatedAt: offeringActivated.json().updatedAt
      });
    assert.equal(closedOffering.statusCode, 201);
    assert.equal(closedOffering.json().status, "closed");
    assert.equal(closedOffering.json().gradebookGuardRevision, 2);
    const archiveBlocked = await inject("POST",
      "/academic/courses/" + courseCreated.json()._id + "/archive", tenantIds[0], {
        expectedUpdatedAt: courseActivated.json().updatedAt,
        reason: "Course retired after its offerings ended."
      });
    assert.equal(archiveBlocked.statusCode, 409);
    const gradebookNoLongerDiscoversClosedOffering = await inject("GET", "/academic/gradebook/offerings", tenantIds[0]);
    assert.equal(gradebookNoLongerDiscoversClosedOffering.statusCode, 200);
    assert.equal(gradebookNoLongerDiscoversClosedOffering.json().items.some(item => item.courseOfferingId === offeringCreated.json()._id), false);

    const completedCalendar = await inject("PATCH",
      "/academic/calendars/" + academicCalendarId + "/terms/T1/complete", tenantIds[0], {
        expectedUpdatedAt: academicCalendarUpdatedAt.toISOString()
      });
    assert.equal(completedCalendar.statusCode, 200);
    assert.equal(completedCalendar.json().terms[0].status, "completed");
    const completedOffering = await inject("POST",
      "/academic/course-offerings/" + offeringCreated.json()._id + "/complete", tenantIds[0], {
        expectedUpdatedAt: closedOffering.json().updatedAt
      });
    assert.equal(completedOffering.statusCode, 201);
    assert.equal(completedOffering.json().status, "completed");
    assert.equal(completedOffering.json().gradebookGuardRevision, 3);
    const archivedCourse = await inject("POST",
      "/academic/courses/" + courseCreated.json()._id + "/archive", tenantIds[0], {
        expectedUpdatedAt: courseActivated.json().updatedAt,
        reason: "Course retired after all dependent offerings completed."
      });
    assert.equal(archivedCourse.statusCode, 201);
    assert.equal(archivedCourse.json().status, "archived");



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
