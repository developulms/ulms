const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoService } = require("../dist/database/mongo.service");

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
