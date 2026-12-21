const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { platformAdminGrantInventoryMigration } = require("../dist/database/migrations/0032-platform-admin-grants-and-audit");
const { platformDemoDatasetsMigration } = require("../dist/database/migrations/0034-platform-demo-datasets");
const { platformDemoDataApprovalsMigration } = require("../dist/database/migrations/0035-platform-demo-data-approvals");

test("MAC demo-data approvals enforce two-person control, expiry-bound queue and transactional audit", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previous = {
    uri: process.env.MONGODB_URI,
    database: process.env.MONGODB_DATABASE,
    acr: process.env.OIDC_PLATFORM_ADMIN_ACR,
    maxAge: process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS
  };
  const databaseName = "ulms_mac_demo_approval_" + process.pid + "_" + Date.now();
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";

  let app;
  try {
    const subjects = {
      "mac-demo-requester": "mac-demo-requester-subject",
      "mac-demo-approver": "mac-demo-approver-subject"
    };
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async credential => {
          const subjectId = subjects[credential];
          if (!subjectId) return null;
          return {
            subjectId,
            tenantIds: ["tenant-a"],
            roles: [],
            permissions: [],
            mfaVerified: true,
            authenticationContext: {
              acr: "urn:ulms:platform-admin:mfa",
              amr: ["pwd", "otp"],
              authTime: Math.floor(Date.now() / 1000)
            }
          };
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    const mongo = app.get(MongoService, { strict: false });
    await platformAdminGrantInventoryMigration.up(mongo.db);
    await platformDemoDatasetsMigration.up(mongo.db);
    await platformDemoDataApprovalsMigration.up(mongo.db);
    const now = new Date();
    const grant = (actorId, permission, suffix) => ({
      actorId, permission, status: "ACTIVE",
      validFrom: new Date(now.getTime() - 60_000),
      validUntil: new Date(now.getTime() + 60 * 60_000),
      grantedBy: "platform-root",
      grantReference: "123e4567-e89b-42d3-a456-4266141740" + suffix
    });
    await mongo.db.collection("platform_admin_grants").insertMany([
      grant(subjects["mac-demo-requester"], "platform.demo_data.manage", "30"),
      grant(subjects["mac-demo-requester"], "platform.action.approve", "31"),
      grant(subjects["mac-demo-approver"], "platform.action.approve", "32"),
      grant(subjects["mac-demo-approver"], "platform.demo_data.manage", "33")
    ]);

    const inject = (method, url, credential, payload) => app.getHttpAdapter().getInstance().inject({
      method, url,
      headers: { authorization: "Bearer " + credential },
      ...(payload ? { payload } : {})
    });
    const datasetId = "123e4567-e89b-42d3-a456-426614174040";
    const dataset = {
      datasetId,
      name: "Synthetic approval test dataset",
      description: "Synthetic test data only",
      environment: "TEST",
      records: [{
        fixtureId: "demo-student-01",
        entityType: "student",
        displayName: "Example Learner",
        demoOnly: true,
        attributes: { studentNumber: "DEMO-001", email: "learner@example.invalid" }
      }]
    };

    const requested = await inject("POST", "/platform/mac/demo-data/approvals", "mac-demo-requester", {
      action: "create", datasetId, dataset
    });
    assert.equal(requested.statusCode, 201);
    const approvalId = requested.json().approvalId;
    assert.match(approvalId, /^[0-9a-f-]{36}$/i);
    assert.equal(requested.json().status, "PENDING");

    const requesterQueue = await inject("GET", "/platform/mac/demo-data/approvals", "mac-demo-requester");
    assert.equal(requesterQueue.statusCode, 200);
    assert.deepEqual(requesterQueue.json(), []);

    const selfDecision = await inject("POST", "/platform/mac/demo-data/approvals/" + approvalId + "/decision", "mac-demo-requester", {
      decision: "APPROVED"
    });
    assert.equal(selfDecision.statusCode, 409);

    const queue = await inject("GET", "/platform/mac/demo-data/approvals", "mac-demo-approver");
    assert.equal(queue.statusCode, 200);
    assert.equal(queue.json().length, 1);
    assert.equal(queue.json()[0].approvalId, approvalId);
    assert.equal(queue.json()[0].requestedBy, subjects["mac-demo-requester"]);
    assert.equal(Object.hasOwn(queue.json()[0], "dataset"), false);

    const decided = await inject("POST", "/platform/mac/demo-data/approvals/" + approvalId + "/decision", "mac-demo-approver", {
      decision: "APPROVED"
    });
    assert.equal(decided.statusCode, 201);
    assert.equal(decided.json().status, "APPROVED");

    const requesterStatus = await inject("GET", "/platform/mac/demo-data/approvals/" + approvalId, "mac-demo-requester");
    assert.equal(requesterStatus.statusCode, 200);
    assert.equal(requesterStatus.json().status, "APPROVED");
    assert.equal(requesterStatus.json().decidedBy, subjects["mac-demo-approver"]);
    assert.equal(Object.hasOwn(requesterStatus.json(), "dataset"), false);
    assert.equal(requesterStatus.headers["cache-control"], "no-store, private");

    const approverCannotExecute = await inject("POST", "/platform/mac/demo-data/approvals/" + approvalId + "/execute", "mac-demo-approver");
    assert.equal(approverCannotExecute.statusCode, 409);

    const executed = await inject("POST", "/platform/mac/demo-data/approvals/" + approvalId + "/execute", "mac-demo-requester");
    assert.equal(executed.statusCode, 201);
    assert.deepEqual(executed.json(), { approvalId, status: "EXECUTED" });
    const createdDataset = await mongo.db.collection("platform_demo_datasets").findOne({ datasetId });
    assert.equal(createdDataset.enabled, false);
    assert.equal(createdDataset.hidden, false);
    assert.equal(createdDataset.records.length, 1);
    const executedStatus = await inject("GET", "/platform/mac/demo-data/approvals/" + approvalId, "mac-demo-requester");
    assert.equal(executedStatus.statusCode, 200);
    assert.equal(executedStatus.json().status, "EXECUTED");
    assert.equal(executedStatus.json().executedBy, subjects["mac-demo-requester"]);
    const replay = await inject("POST", "/platform/mac/demo-data/approvals/" + approvalId + "/execute", "mac-demo-requester");
    assert.equal(replay.statusCode, 409);

    const otherStatus = await inject("GET", "/platform/mac/demo-data/approvals/" + approvalId, "mac-demo-approver");
    assert.equal(otherStatus.statusCode, 404);

    const executeTransition = async (action) => {
      const transitionRequest = await inject("POST", "/platform/mac/demo-data/approvals", "mac-demo-requester", { action, datasetId });
      assert.equal(transitionRequest.statusCode, 201);
      const transitionApprovalId = transitionRequest.json().approvalId;
      const decision = await inject("POST", "/platform/mac/demo-data/approvals/" + transitionApprovalId + "/decision", "mac-demo-approver", { decision: "APPROVED" });
      assert.equal(decision.statusCode, 201);
      assert.equal(decision.json().status, "APPROVED");
      const execution = await inject("POST", "/platform/mac/demo-data/approvals/" + transitionApprovalId + "/execute", "mac-demo-requester");
      assert.equal(execution.statusCode, 201);
      assert.deepEqual(execution.json(), { approvalId: transitionApprovalId, status: "EXECUTED" });
      return transitionApprovalId;
    };

    await executeTransition("enable");
    assert.equal((await mongo.db.collection("platform_demo_datasets").findOne({ datasetId })).enabled, true);
    await executeTransition("disable");
    assert.equal((await mongo.db.collection("platform_demo_datasets").findOne({ datasetId })).enabled, false);
    await executeTransition("hide");
    assert.equal((await mongo.db.collection("platform_demo_datasets").findOne({ datasetId })).hidden, true);
    await executeTransition("unhide");
    assert.equal((await mongo.db.collection("platform_demo_datasets").findOne({ datasetId })).hidden, false);
    await executeTransition("remove");
    assert.equal(await mongo.db.collection("platform_demo_datasets").countDocuments({ datasetId }), 0);

    const expiredApprovalId = "123e4567-e89b-42d3-a456-426614174041";
    await mongo.db.collection("platform_demo_data_approvals").insertOne({
      approvalId: expiredApprovalId, action: "enable",
      datasetId: "123e4567-e89b-42d3-a456-426614174042",
      status: "PENDING", requestedBy: subjects["mac-demo-requester"],
      requestedAt: new Date(Date.now() - 48 * 60 * 60_000),
      expiresAt: new Date(Date.now() - 24 * 60 * 60_000)
    });
    const expiredStatus = await inject("GET", "/platform/mac/demo-data/approvals/" + expiredApprovalId, "mac-demo-requester");
    assert.equal(expiredStatus.statusCode, 200);
    assert.equal(expiredStatus.json().status, "EXPIRED");
    const expiredStored = await mongo.db.collection("platform_demo_data_approvals").findOne({ approvalId: expiredApprovalId });
    assert.equal(expiredStored.status, "EXPIRED");

    const emptyQueue = await inject("GET", "/platform/mac/demo-data/approvals", "mac-demo-approver");
    assert.equal(emptyQueue.statusCode, 200);
    assert.deepEqual(emptyQueue.json(), []);

    const stored = await mongo.db.collection("platform_demo_data_approvals").findOne({ approvalId });
    assert.equal(stored.status, "EXECUTED");
    assert.equal(stored.executedBy, subjects["mac-demo-requester"]);
    assert.equal(stored.requestedBy, subjects["mac-demo-requester"]);
    assert.equal(stored.decidedBy, subjects["mac-demo-approver"]);
    assert.equal(await mongo.db.collection("platform_demo_datasets").countDocuments({ datasetId }), 0);

    const audit = await mongo.db.collection("platform_audit_events").find({
      resourceType: "platform_demo_data_approval"
    }).toArray();
    assert.ok(audit.length >= 6);
    assert.ok(audit.some(event => event.outcome === "DENIED"));
    assert.ok(audit.some(event => event.operation === "platform.demo_data.approval.decision" && event.outcome === "SUCCESS"));
    assert.ok(audit.some(event => event.operation === "platform.demo_data.execute" && event.outcome === "SUCCESS"));
    assert.ok(audit.every(event => /^[a-f0-9]{64}$/.test(event.integrityHash)));
  } finally {
    if (app) {
      const mongo = app.get(MongoService, { strict: false });
      if (mongo?.isConnected) await mongo.db.dropDatabase();
      await app.close();
    }
    if (previous.uri === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previous.uri;
    if (previous.database === undefined) delete process.env.MONGODB_DATABASE; else process.env.MONGODB_DATABASE = previous.database;
    if (previous.acr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = previous.acr;
    if (previous.maxAge === undefined) delete process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS; else process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = previous.maxAge;
  }
});
