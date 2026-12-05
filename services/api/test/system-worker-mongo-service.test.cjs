const test = require("node:test");
const assert = require("node:assert/strict");
const { SystemWorkerMongoService } = require("../dist/system-workers/system-worker-mongo.service");

test("worker database never falls back to the API MongoDB URI", async () => {
  const previousApiUri = process.env.MONGODB_URI;
  const previousWorkerUri = process.env.SYSTEM_WORKER_MONGODB_URI;
  try {
    process.env.MONGODB_URI = "mongodb://api-only.invalid:27017/ulms";
    delete process.env.SYSTEM_WORKER_MONGODB_URI;
    const workerMongo = new SystemWorkerMongoService();
    await workerMongo.onModuleInit();
    assert.equal(workerMongo.isConnected, false);
    assert.equal(await workerMongo.ping(), false);
    assert.throws(() => workerMongo.db, /SYSTEM_WORKER_MONGODB_URI/);
  } finally {
    if (previousApiUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previousApiUri;
    if (previousWorkerUri === undefined) delete process.env.SYSTEM_WORKER_MONGODB_URI;
    else process.env.SYSTEM_WORKER_MONGODB_URI = previousWorkerUri;
  }
});

test("worker database pool size is bounded when its own URI is configured", async () => {
  const previousUri = process.env.SYSTEM_WORKER_MONGODB_URI;
  const previousPool = process.env.SYSTEM_WORKER_MONGODB_MAX_POOL_SIZE;
  try {
    process.env.SYSTEM_WORKER_MONGODB_URI = "mongodb://127.0.0.1:1/ulms";
    process.env.SYSTEM_WORKER_MONGODB_MAX_POOL_SIZE = "51";
    const workerMongo = new SystemWorkerMongoService();
    await assert.rejects(workerMongo.onModuleInit(), /between 1 and 50/);
    assert.equal(workerMongo.isConnected, false);
  } finally {
    if (previousUri === undefined) delete process.env.SYSTEM_WORKER_MONGODB_URI;
    else process.env.SYSTEM_WORKER_MONGODB_URI = previousUri;
    if (previousPool === undefined) delete process.env.SYSTEM_WORKER_MONGODB_MAX_POOL_SIZE;
    else process.env.SYSTEM_WORKER_MONGODB_MAX_POOL_SIZE = previousPool;
  }
});
