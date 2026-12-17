const test = require("node:test");
const assert = require("node:assert/strict");
const { AgentWorkerMongoService } = require("../dist/agent/agent-worker-mongo.service");

test("dedicated agent-worker MongoDB commits and rolls back on a live replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI
}, async () => {
  const previousUri = process.env.AGENT_WORKER_MONGODB_URI;
  const previousDatabase = process.env.AGENT_WORKER_MONGODB_DATABASE;
  process.env.AGENT_WORKER_MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.AGENT_WORKER_MONGODB_DATABASE = "ulms_agent_worker_integration_" + process.pid;

  const service = new AgentWorkerMongoService();
  try {
    await service.onModuleInit();
    const topology = await service.db.admin().command({ hello: 1 });
    assert.equal(typeof topology.setName, "string", "agent worker must use a replica set");
    await service.db.createCollection("agent_conversations");
    await service.db.createCollection("agent_messages");
    const conversations = service.db.collection("agent_conversations");
    const messages = service.db.collection("agent_messages");

    await assert.rejects(
      service.withTransaction(async session => {
        await messages.insertOne({ _id: "rollback", tenantId: "tenant-a" }, { session });
        throw new Error("intentional agent transaction rollback");
      }),
      /intentional agent transaction rollback/
    );
    assert.equal(await messages.countDocuments({ _id: "rollback" }), 0);

    const result = await service.withTransaction(async session => {
      await conversations.insertOne({
        _id: "conversation-a", tenantId: "tenant-a", ownerId: "user-a",
        status: "active", messageCount: 1, updatedAt: new Date()
      }, { session });
      await messages.insertOne({
        _id: "user-message-a", tenantId: "tenant-a", conversationId: "conversation-a",
        ownerId: "user-a", role: "user", content: "Hello", status: "processing", createdAt: new Date()
      }, { session });
      await messages.updateOne(
        { _id: "user-message-a", tenantId: "tenant-a", ownerId: "user-a", status: "processing" },
        { $set: { status: "completed" } },
        { session }
      );
      await messages.insertOne({
        _id: "assistant-message-a", tenantId: "tenant-a", conversationId: "conversation-a",
        ownerId: "user-a", role: "assistant", content: "Hello back", status: "completed", createdAt: new Date()
      }, { session });
      await conversations.updateOne(
        { _id: "conversation-a", tenantId: "tenant-a", ownerId: "user-a" },
        { $inc: { messageCount: 1 } },
        { session }
      );
      return "assistant-response-committed";
    });

    assert.equal(result, "assistant-response-committed");
    assert.equal(await messages.countDocuments({ tenantId: "tenant-a", conversationId: "conversation-a" }), 2);
    assert.equal(await conversations.findOne({ _id: "conversation-a" }).then(row => row.messageCount), 2);
  } finally {
    try { if (service.isConnected) await service.db.dropDatabase(); }
    finally {
      await service.onModuleDestroy();
      if (previousUri === undefined) delete process.env.AGENT_WORKER_MONGODB_URI;
      else process.env.AGENT_WORKER_MONGODB_URI = previousUri;
      if (previousDatabase === undefined) delete process.env.AGENT_WORKER_MONGODB_DATABASE;
      else process.env.AGENT_WORKER_MONGODB_DATABASE = previousDatabase;
    }
  }
});
