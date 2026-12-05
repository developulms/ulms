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

test("tenant collection rejects tenant ownership changes through every supported update operator", async () => {
  const collection = { updateOne: async () => ({ acknowledged: true, matchedCount: 1, modifiedCount: 1 }) };
  const context = new TenantContextService();
  const repository = new TenantMongoCollection(collection, context);
  const customPrototypeSet = Object.create({ inherited: true });
  customPrototypeSet.tenantId = "university-b";
  const forbiddenUpdates = [
    { $set: customPrototypeSet },
    { $set: { tenantId: "university-b" } },
    { $set: { "tenantId.region": "other" } },
    { $setOnInsert: { tenantId: "university-b" } },
    { $unset: { tenantId: "" } },
    { $inc: { tenantId: 1 } },
    { $rename: { tenantId: "formerTenantId" } },
    { $rename: { formerTenantId: "tenantId" } }
  ];

  await context.run({ tenantId: "university-a", subjectId: "user-1" }, async () => {
    for (const update of forbiddenUpdates) {
      assert.throws(() => repository.updateOne({ recordId: "record-1" }, update), ForbiddenException);
      assert.throws(() => repository.updateMany({ recordId: "record-1" }, update), ForbiddenException);
    }
  });
});

test("tenant aggregation rejects prohibited stages nested in pipeline expressions", () => {
  const collection = { aggregate: () => ({ toArray: async () => [] }) };
  const context = new TenantContextService();
  const repository = new TenantMongoCollection(collection, context);

  context.run({ tenantId: "university-a", subjectId: "user-1" }, () => {
    assert.throws(
      () => repository.aggregate([{ $facet: { joined: [{ $lookup: { from: "users", as: "users" } }] } }]),
      ForbiddenException
    );
    assert.throws(
      () => repository.aggregate([{ $facet: { merged: [{ $unionWith: "other_tenant_data" }] } }]),
      ForbiddenException
    );
    assert.throws(
      () => repository.aggregate([{ $facet: { output: [{ $merge: { into: "global_records" } }] } }]),
      ForbiddenException
    );
  });
});

test("tenant collection rejects MongoDB update pipelines until tenant-safe validation exists", async () => {
  const calls = [];
  const collection = {
    updateOne: async (...args) => { calls.push(["updateOne", ...args]); return { acknowledged: true, matchedCount: 1, modifiedCount: 1 }; },
    updateMany: async (...args) => { calls.push(["updateMany", ...args]); return { acknowledged: true, matchedCount: 1, modifiedCount: 1 }; }
  };
  const context = new TenantContextService();
  const repository = new TenantMongoCollection(collection, context);
  const pipeline = [
    { $set: { tenantId: "university-b" } },
    { $replaceWith: { $mergeObjects: ["$$ROOT", { tenantId: "university-c" }] } }
  ];

  await context.run({ tenantId: "university-a", subjectId: "user-1" }, async () => {
    assert.throws(
      () => repository.updateOne({ recordId: "record-1" }, pipeline),
      ForbiddenException
    );
    assert.throws(
      () => repository.updateMany({ recordId: "record-1" }, pipeline),
      ForbiddenException
    );
  });

  assert.deepEqual(calls, []);
});

test("tenant update validation rejects accessors without invoking getters", async () => {
  let getterInvoked = false;
  let updateCalled = false;
  const collection = {
    updateOne: async () => { updateCalled = true; return { acknowledged: true, matchedCount: 1, modifiedCount: 1 }; }
  };
  const context = new TenantContextService();
  const repository = new TenantMongoCollection(collection, context);
  const fields = {};
  Object.defineProperty(fields, "tenantId", {
    enumerable: true,
    get() {
      getterInvoked = true;
      return "university-b";
    }
  });

  await context.run({ tenantId: "university-a", subjectId: "user-1" }, async () => {
    assert.throws(
      () => repository.updateOne({ recordId: "record-1" }, { $set: fields }),
      ForbiddenException
    );
  });
  assert.equal(getterInvoked, false);
  assert.equal(updateCalled, false);
});

test("tenant aggregation validation rejects accessor-backed stages without invoking getters", () => {
  let getterInvoked = false;
  const collection = { aggregate: () => ({ toArray: async () => [] }) };
  const context = new TenantContextService();
  const repository = new TenantMongoCollection(collection, context);
  const stage = {};
  Object.defineProperty(stage, "$lookup", {
    enumerable: true,
    get() {
      getterInvoked = true;
      return { from: "other_tenant_data", as: "records" };
    }
  });

  context.run({ tenantId: "university-a", subjectId: "user-1" }, () => {
    assert.throws(
      () => repository.aggregate([stage]),
      ForbiddenException
    );
  });
  assert.equal(getterInvoked, false);
});


test("tenant aggregation rejects custom-prototype arrays and objects before reaching MongoDB", () => {
  let aggregateCalled = false;
  const collection = {
    aggregate: () => {
      aggregateCalled = true;
      return { toArray: async () => [] };
    }
  };
  const context = new TenantContextService();
  const repository = new TenantMongoCollection(collection, context);
  const customPrototypeArray = [{ $lookup: { from: "other_tenant_data", as: "records" } }];
  Object.setPrototypeOf(customPrototypeArray, Object.create(Array.prototype));
  const customPrototypeStage = Object.create({ inherited: true });
  customPrototypeStage.$facet = {
    nested: [{ $lookup: { from: "other_tenant_data", as: "records" } }]
  };

  context.run({ tenantId: "university-a", subjectId: "user-1" }, () => {
    assert.throws(() => repository.aggregate(customPrototypeArray), ForbiddenException);
    assert.throws(() => repository.aggregate([customPrototypeStage]), ForbiddenException);
  });
  assert.equal(aggregateCalled, false);
});
