const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { MongoClient } = require("mongodb");

const adminUri = process.env.SYSTEM_WORKER_MONGODB_AUTH_TEST_ADMIN_URI;
const databaseName = process.env.SYSTEM_WORKER_MONGODB_AUTH_TEST_DATABASE || "ulms_worker_auth_test";

test("dedicated system-worker MongoDB role permits only its declared collection actions", {
  skip: !adminUri && "MongoDB authorization test URI is not configured."
}, async () => {
  const admin = new MongoClient(adminUri);
  const username = "ulms_worker_" + randomBytes(6).toString("hex");
  const password = randomBytes(24).toString("hex");
  let worker;
  let adminConnected = false;

  try {
    await admin.connect();
    adminConnected = true;
    const database = admin.db(databaseName);
    const privileges = [
      { resource: { db: databaseName, collection: "outbox_events" }, actions: ["find", "update"] },
      { resource: { db: databaseName, collection: "platform_system_workers" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "platform_system_worker_revocations" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "platform_audit_events" }, actions: ["insert"] }
    ];
    await database.command({ createRole: "ulmsSystemWorker", privileges, roles: [] });
    await database.command({
      createUser: username,
      pwd: password,
      roles: [{ role: "ulmsSystemWorker", db: databaseName }]
    });

    await database.collection("outbox_events").insertOne({ _id: "event-1", status: "pending" });
    await database.collection("platform_system_workers").insertOne({ _id: "worker-1", enabled: true });
    await database.collection("platform_system_worker_revocations").insertOne({ _id: "revoked-1" });
    await database.collection("tenant_courses").insertOne({ _id: "course-1", tenantId: "tenant-1" });

    const workerUrl = new URL(adminUri);
    workerUrl.username = username;
    workerUrl.password = password;
    workerUrl.searchParams.set("authSource", databaseName);
    worker = new MongoClient(workerUrl.toString());
    await worker.connect();
    const workerDb = worker.db(databaseName);

    assert.equal((await workerDb.collection("outbox_events").findOne({ _id: "event-1" })).status, "pending");
    assert.equal((await workerDb.collection("platform_system_workers").findOne({ _id: "worker-1" })).enabled, true);
    assert.equal((await workerDb.collection("platform_system_worker_revocations").findOne({ _id: "revoked-1" }))._id, "revoked-1");
    assert.equal((await workerDb.collection("outbox_events").updateOne(
      { _id: "event-1" }, { $set: { status: "processing" } }
    )).modifiedCount, 1);
    await workerDb.collection("platform_audit_events").insertOne({ _id: "audit-1", action: "outbox.dispatch" });

    const denied = (operation) => assert.rejects(operation, (error) =>
      error && (error.code === 13 || error.codeName === "Unauthorized")
    );
    await denied(workerDb.collection("platform_audit_events").updateOne(
      { _id: "audit-1" }, { $set: { action: "tampered" } }
    ));
    await denied(workerDb.collection("platform_audit_events").deleteOne({ _id: "audit-1" }));
    await denied(workerDb.collection("outbox_events").insertOne({ _id: "forbidden-event" }));
    await denied(workerDb.collection("platform_system_workers").updateOne(
      { _id: "worker-1" }, { $set: { enabled: false } }
    ));
    await denied(workerDb.collection("platform_system_worker_revocations").insertOne({ _id: "forbidden-revocation" }));
    await denied(workerDb.collection("tenant_courses").findOne({ _id: "course-1" }));

    const audit = await database.collection("platform_audit_events").findOne({ _id: "audit-1" });
    assert.equal(audit.action, "outbox.dispatch");
    assert.equal(await database.collection("platform_audit_events").countDocuments({ _id: "forbidden-event" }), 0);
  } finally {
    if (worker) await worker.close().catch(() => undefined);
    if (adminConnected) {
      await admin.db(databaseName).dropDatabase().catch(() => undefined);
      await admin.close().catch(() => undefined);
    }
  }
});
