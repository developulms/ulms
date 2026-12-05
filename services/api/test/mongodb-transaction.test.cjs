const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoService, MongoSessionCleanupError } = require("../dist/database/mongo.service");

test("transactions fail when MongoDB is not connected", async () => {
  const service = Object.create(MongoService.prototype);
  service.client = null;
  service.database = null;
  await assert.rejects(service.withTransaction(async () => "ok"), /MongoDB is not connected/);
});

test("transactions reject standalone MongoDB topology", async () => {
  const service = Object.create(MongoService.prototype);
  service.client = { startSession: () => { throw new Error("must not start a session"); } };
  service.database = { admin: () => ({ command: async () => ({ ok: 1 }) }) };
  await assert.rejects(
    service.withTransaction(async () => "ok"),
    /require a MongoDB replica set or sharded cluster/
  );
});

test("transactions run on replica-set topology and always end the session", async () => {
  let ended = false;
  let committed = false;
  const session = {
    withTransaction: async (operation, options) => {
      assert.deepEqual(options, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
      committed = true;
      return operation();
    },
    endSession: async () => { ended = true; }
  };
  const service = Object.create(MongoService.prototype);
  service.client = { startSession: () => session };
  service.database = { admin: () => ({ command: async () => ({ ok: 1, setName: "rs0" }) }) };

  const result = await service.withTransaction(async (activeSession) => {
    assert.equal(activeSession, session);
    return "committed";
  });

  assert.equal(result, "committed");
  assert.equal(committed, true);
  assert.equal(ended, true);
});

test("transaction callback failures propagate and always end the session", async () => {
  let ended = false;
  const failure = new Error("domain write failed");
  const session = {
    withTransaction: async (operation) => operation(),
    endSession: async () => { ended = true; }
  };
  const service = Object.create(MongoService.prototype);
  service.client = { startSession: () => session };
  service.database = { admin: () => ({ command: async () => ({ ok: 1, setName: "rs0" }) }) };

  await assert.rejects(service.withTransaction(async () => { throw failure; }), failure);
  assert.equal(ended, true);
});

test("session cleanup runs when the driver transaction helper rejects", async () => {
  let ended = false;
  const failure = new Error("commit failed");
  const session = {
    withTransaction: async () => { throw failure; },
    endSession: async () => { ended = true; }
  };
  const service = Object.create(MongoService.prototype);
  service.client = { startSession: () => session };
  service.database = { admin: () => ({ command: async () => ({ ok: 1, setName: "rs0" }) }) };

  await assert.rejects(service.withTransaction(async () => "unused"), failure);
  assert.equal(ended, true);
});

test("transaction callback result reflects the final driver callback attempt", async () => {
  let attempt = 0;
  let ended = false;
  const session = {
    withTransaction: async (operation) => {
      await operation();
      return operation();
    },
    endSession: async () => { ended = true; }
  };
  const service = Object.create(MongoService.prototype);
  service.client = { startSession: () => session };
  service.database = { admin: () => ({ command: async () => ({ ok: 1, setName: "rs0" }) }) };

  const result = await service.withTransaction(async () => ++attempt);
  assert.equal(attempt, 2);
  assert.equal(result, 2);
  assert.equal(ended, true);
});


test("transaction and cleanup failures are both retained for diagnosis", async () => {
  const transactionFailure = new Error("commit failed");
  const cleanupFailure = new Error("session cleanup failed");
  const session = {
    withTransaction: async () => { throw transactionFailure; },
    endSession: async () => { throw cleanupFailure; }
  };
  const service = Object.create(MongoService.prototype);
  service.client = { startSession: () => session };
  service.database = { admin: () => ({ command: async () => ({ ok: 1, setName: "rs0" }) }) };

  await assert.rejects(
    service.withTransaction(async () => "unused"),
    (error) => {
      assert.equal(error instanceof AggregateError, true);
      assert.deepEqual(error.errors, [transactionFailure, cleanupFailure]);
      return true;
    }
  );
});

test("session cleanup failure is surfaced when the transaction itself succeeds", async () => {
  const cleanupFailure = new Error("session cleanup failed");
  const session = {
    withTransaction: async (operation) => operation(),
    endSession: async () => { throw cleanupFailure; }
  };
  const service = Object.create(MongoService.prototype);
  service.client = { startSession: () => session };
  service.database = { admin: () => ({ command: async () => ({ ok: 1, setName: "rs0" }) }) };

  await assert.rejects(
    service.withTransaction(async () => "committed"),
    (error) => {
      assert.equal(error instanceof MongoSessionCleanupError, true);
      assert.equal(error.transactionCommitted, true);
      assert.equal(error.cleanupError, cleanupFailure);
      return true;
    }
  );
});
