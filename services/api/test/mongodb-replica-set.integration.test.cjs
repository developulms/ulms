const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoService } = require("../dist/database/mongo.service");

test("MongoDB replica-set transactions commit and roll back against a live server", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = process.env.MONGODB_REPLICA_SET_TEST_DATABASE ?? "ulms_replica_set_integration_test";

  const service = new MongoService();
  const collectionName = "transaction_integration_" + process.pid + "_" + Date.now();

  try {
    await service.onModuleInit();
    const topology = await service.db.admin().command({ hello: 1 });
    assert.equal(typeof topology.setName, "string", "the integration target must be a replica set");
    const collection = service.db.collection(collectionName);
    await collection.insertOne({ _id: "setup" });

    await assert.rejects(
      service.withTransaction(async (session) => {
        await collection.insertOne({ _id: "rolled-back" }, { session });
        throw new Error("intentional transaction rollback");
      }),
      /intentional transaction rollback/
    );
    assert.equal(await collection.countDocuments({ _id: "rolled-back" }), 0);

    const result = await service.withTransaction(async (session) => {
      await collection.insertOne({ _id: "committed" }, { session });
      return "transaction-committed";
    });
    assert.equal(result, "transaction-committed");
    assert.equal(await collection.countDocuments({ _id: "committed" }), 1);
  } finally {
    try {
      if (service.isConnected) {
        await service.db.collection(collectionName).drop().catch((error) => {
          if (error.codeName !== "NamespaceNotFound") throw error;
        });
      }
    } finally {
      await service.onModuleDestroy();
      if (previousUri === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = previousUri;
      if (previousDatabase === undefined) delete process.env.MONGODB_DATABASE;
      else process.env.MONGODB_DATABASE = previousDatabase;
    }
  }
});
