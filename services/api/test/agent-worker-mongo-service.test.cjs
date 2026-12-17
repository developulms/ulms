const test = require("node:test");
const assert = require("node:assert/strict");
const { AgentWorkerMongoService } = require("../dist/agent/agent-worker-mongo.service");

test("agent worker database never falls back to the API MongoDB URI", async () => {
  const previousApiUri = process.env.MONGODB_URI;
  const previousWorkerUri = process.env.AGENT_WORKER_MONGODB_URI;
  try {
    process.env.MONGODB_URI = "mongodb://api-only.invalid:27017/ulms";
    delete process.env.AGENT_WORKER_MONGODB_URI;
    const workerMongo = new AgentWorkerMongoService();
    await workerMongo.onModuleInit();
    assert.equal(workerMongo.isConnected, false);
    assert.throws(() => workerMongo.db, /AGENT_WORKER_MONGODB_URI/);
  } finally {
    if (previousApiUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previousApiUri;
    if (previousWorkerUri === undefined) delete process.env.AGENT_WORKER_MONGODB_URI;
    else process.env.AGENT_WORKER_MONGODB_URI = previousWorkerUri;
  }
});

test("agent worker database pool size is bounded", async () => {
  const previousUri = process.env.AGENT_WORKER_MONGODB_URI;
  const previousPool = process.env.AGENT_WORKER_MONGODB_MAX_POOL_SIZE;
  try {
    process.env.AGENT_WORKER_MONGODB_URI = "mongodb://127.0.0.1:1/ulms";
    process.env.AGENT_WORKER_MONGODB_MAX_POOL_SIZE = "21";
    const workerMongo = new AgentWorkerMongoService();
    await assert.rejects(workerMongo.onModuleInit(), /between 1 and 20/);
    assert.equal(workerMongo.isConnected, false);
  } finally {
    if (previousUri === undefined) delete process.env.AGENT_WORKER_MONGODB_URI;
    else process.env.AGENT_WORKER_MONGODB_URI = previousUri;
    if (previousPool === undefined) delete process.env.AGENT_WORKER_MONGODB_MAX_POOL_SIZE;
    else process.env.AGENT_WORKER_MONGODB_MAX_POOL_SIZE = previousPool;
  }
});
