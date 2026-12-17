const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoClient } = require("mongodb");
const { randomUUID } = require("node:crypto");

test("agent worker database role grants only conversation and message collection actions", {
  skip: !process.env.SYSTEM_WORKER_MONGODB_AUTH_TEST_ADMIN_URI
}, async () => {
  const adminUri = process.env.SYSTEM_WORKER_MONGODB_AUTH_TEST_ADMIN_URI;
  const databaseName = (process.env.SYSTEM_WORKER_MONGODB_AUTH_TEST_DATABASE ?? "ulms_worker_auth_integration_test") + "_agent_worker";
  const roleName = "ulmsAgentWorker";
  const userName = "agent_worker_ci_" + process.pid;
  const password = randomUUID() + randomUUID();
  const admin = new MongoClient(adminUri);
  let worker;
  let adminConnected = false;
  const adminDb = () => admin.db(databaseName);

  try {
    await admin.connect();
    adminConnected = true;
    const privileges = [
      { resource: { db: databaseName, collection: "agent_conversations" }, actions: ["find", "update"] },
      { resource: { db: databaseName, collection: "agent_messages" }, actions: ["find", "insert", "update"] }
    ];
    const existingRole = await adminDb().command({ rolesInfo: { role: roleName, db: databaseName }, showPrivileges: true });
    if (existingRole.roles?.length) {
      await adminDb().command({ updateRole: roleName, privileges, roles: [] });
    } else {
      await adminDb().command({ createRole: roleName, privileges, roles: [] });
    }
    for (const name of ["agent_conversations", "agent_messages", "platform_audit_events", "outbox_events"]) {
      const exists = await adminDb().listCollections({ name }, { nameOnly: true }).hasNext();
      if (!exists) await adminDb().createCollection(name);
    }
    await adminDb().collection("agent_conversations").insertOne({
      _id: "conversation-" + process.pid, tenantId: "tenant-a", ownerId: "user-a", status: "active"
    });
    await adminDb().collection("agent_messages").insertOne({
      _id: "message-" + process.pid, tenantId: "tenant-a", conversationId: "conversation-" + process.pid,
      ownerId: "user-a", role: "user", content: "hello", status: "received", createdAt: new Date()
    });
    await adminDb().command({
      createUser: userName,
      pwd: password,
      roles: [{ role: roleName, db: databaseName }]
    });

    const workerUrl = new URL(adminUri);
    workerUrl.username = userName;
    workerUrl.password = password;
    workerUrl.pathname = "/" + databaseName;
    workerUrl.searchParams.set("authSource", databaseName);
    worker = new MongoClient(workerUrl.toString());
    await worker.connect();
    const workerDb = worker.db(databaseName);

    const conversation = await workerDb.collection("agent_conversations").findOne({ _id: "conversation-" + process.pid });
    assert.equal(conversation.ownerId, "user-a");
    await workerDb.collection("agent_conversations").updateOne(
      { _id: conversation._id },
      { $set: { status: "active" } }
    );
    await workerDb.collection("agent_messages").insertOne({
      _id: "assistant-" + process.pid, tenantId: "tenant-a", conversationId: conversation._id,
      ownerId: "user-a", role: "assistant", content: "hello back", status: "completed", createdAt: new Date()
    });
    assert.ok(await workerDb.collection("agent_messages").findOne({ _id: "assistant-" + process.pid }));

    await assert.rejects(
      workerDb.collection("platform_audit_events").findOne({}),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("outbox_events").findOne({}),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("agent_messages").deleteOne({ _id: "assistant-" + process.pid }),
      error => error && error.code === 13
    );
  } finally {
    if (worker) await worker.close();
    if (admin) {
      if (adminConnected) {
        await adminDb().command({ dropUser: userName }).catch(() => undefined);
        await adminDb().command({ dropRole: roleName }).catch(() => undefined);
        for (const name of ["agent_conversations", "agent_messages", "platform_audit_events", "outbox_events"]) {
          await adminDb().collection(name).deleteMany({ _id: { $in: [
            "conversation-" + process.pid,
            "message-" + process.pid,
            "assistant-" + process.pid
          ] } }).catch(() => undefined);
        }
      }
      await admin.close();
    }
  }
});
