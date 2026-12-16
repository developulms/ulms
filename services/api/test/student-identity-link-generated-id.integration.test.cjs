const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoClient } = require("mongodb");
const { studentIdentityLinksMigration } = require("../dist/database/migrations/0037-tenant-student-identity-links");
const { studentIdentityLinkGeneratedIdMigration } = require("../dist/database/migrations/0038-student-identity-link-generated-id");

test("strict student identity-link migrations accept MongoDB-generated primary keys on a live replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI
}, async () => {
  const client = new MongoClient(process.env.MONGODB_REPLICA_SET_TEST_URI);
  const databaseName = "ulms_identity_link_validation_" + process.pid + "_" + Date.now();
  const database = client.db(databaseName);
  try {
    await client.connect();
    await studentIdentityLinksMigration.up(database);
    await studentIdentityLinkGeneratedIdMigration.up(database);
    const collection = database.collection("tenant_student_identity_links");
    const result = await collection.insertOne({
      tenantId: "tenant-integration",
      subjectId: "subject-integration",
      studentResourceId: "student-integration",
      status: "ACTIVE",
      linkedAt: new Date(),
      linkedBy: "registrar-integration"
    });
    assert.ok(result.insertedId, "MongoDB should generate the identity-link primary key");
    const persisted = await collection.findOne({ _id: result.insertedId });
    assert.equal(persisted.subjectId, "subject-integration");
    assert.equal(persisted.studentResourceId, "student-integration");
  } finally {
    await database.dropDatabase().catch(() => undefined);
    await client.close();
  }
});
