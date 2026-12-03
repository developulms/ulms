const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { TenantMongoCollection } = require("../dist/tenancy/tenant-mongo-collection");
const { withTenantScope } = require("../dist/tenancy/tenant-scoped-query");
const { ForbiddenException } = require("@nestjs/common");

test("tenant context is isolated and required", () => {
  const context = new TenantContextService();
  assert.throws(() => context.require(), /Tenant context is required/);
  const value = context.run(
    { tenantId: "university-a", subjectId: "user-1" },
    () => context.require()
  );
  assert.deepEqual(value, { tenantId: "university-a", subjectId: "user-1" });
  assert.equal(context.current, undefined);
});

test("tenant context survives asynchronous continuations", async () => {
  const context = new TenantContextService();
  const tenantId = await context.run(
    { tenantId: "university-a", subjectId: "user-1" },
    async () => {
      await Promise.resolve();
      return context.tenantId;
    }
  );
  assert.equal(tenantId, "university-a");
});

test("tenant query scope always injects the active tenant", () => {
  const context = new TenantContextService();
  const filter = context.run(
    { tenantId: "university-a", subjectId: "user-1" },
    () => withTenantScope({ status: "active" }, context)
  );
  assert.deepEqual(filter, { status: "active", tenantId: "university-a" });
});

test("tenant query scope rejects a conflicting tenant", () => {
  const context = new TenantContextService();
  assert.throws(
    () => context.run(
      { tenantId: "university-a", subjectId: "user-1" },
      () => withTenantScope({ tenantId: "university-b" }, context)
    ),
    ForbiddenException
  );
});

test("tenant collection scopes reads and injects tenant on inserts", async () => {
  const calls = [];
  const collection = {
    findOne: async (filter) => { calls.push(["findOne", filter]); return null; },
    insertOne: async (document) => { calls.push(["insertOne", document]); return { acknowledged: true }; }
  };
  const context = new TenantContextService();
  const repository = new TenantMongoCollection(collection, context);

  await context.run({ tenantId: "university-a", subjectId: "user-1" }, async () => {
    await repository.findOne({ recordId: "record-1" });
    await repository.insertOne({ recordId: "record-2" });
    await assert.rejects(
      repository.insertOne({ recordId: "record-3", tenantId: "university-b" }),
      ForbiddenException
    );
  });

  assert.deepEqual(calls[0], ["findOne", { recordId: "record-1", tenantId: "university-a" }]);
  assert.deepEqual(calls[1], ["insertOne", { recordId: "record-2", tenantId: "university-a" }]);
});

test("tenant collection blocks tenant reassignment and cross-tenant filters", async () => {
  const collection = { updateOne: async () => ({ acknowledged: true, matchedCount: 1, modifiedCount: 1 }) };
  const context = new TenantContextService();
  const repository = new TenantMongoCollection(collection, context);

  await context.run({ tenantId: "university-a", subjectId: "user-1" }, async () => {
    assert.throws(
      () => repository.updateOne({ recordId: "record-1" }, { $set: { tenantId: "university-b" } }),
      ForbiddenException
    );
    assert.throws(
      () => repository.updateOne({ tenantId: "university-b" }, { $set: { status: "closed" } }),
      ForbiddenException
    );
    assert.throws(
      () => repository.updateOne({ recordId: "record-2" }, { $rename: { legacyTenant: "tenantId" } }),
      ForbiddenException
    );
    assert.throws(
      () => repository.updateOne({ recordId: "record-3" }, { name: "replacement-document" }),
      ForbiddenException,
      "replacement documents must not be allowed to remove tenantId"
    );
    assert.throws(
      () => repository.updateOne({ recordId: "record-4" }, [{ $set: { tenantId: "university-b" } }]),
      ForbiddenException,
      "update pipelines must not bypass tenant immutability"
    );
    assert.throws(
      () => repository.updateOne({ recordId: "record-5" }, { $set: { "profile.tenantId": "university-b" } }),
      ForbiddenException
    );
    assert.throws(
      () => repository.updateMany({ recordId: "record-6" }, { $set: { profile: { nested: { tenantId: "university-b" } } } }),
      ForbiddenException
    );
  });
});

test("tenant aggregation prepends tenant match and rejects cross-collection stages", () => {
  let captured;
  const collection = {
    aggregate: (pipeline) => { captured = pipeline; return { toArray: async () => [] }; }
  };
  const context = new TenantContextService();
  const repository = new TenantMongoCollection(collection, context);

  context.run({ tenantId: "university-a", subjectId: "user-1" }, () => {
    repository.aggregate([{ $group: { _id: "$status" } }]);
    assert.deepEqual(captured[0], { $match: { tenantId: "university-a" } });
    assert.throws(() => repository.aggregate([{ $lookup: { from: "users", as: "users" } }]), ForbiddenException);
    assert.throws(() => repository.aggregate([{ $search: { text: { query: "term", path: "name" } } }]), ForbiddenException);
    assert.throws(() => repository.aggregate([{ $vectorSearch: { index: "idx" } }]), ForbiddenException);
  });
});
