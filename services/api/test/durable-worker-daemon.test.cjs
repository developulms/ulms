const test = require("node:test");
const assert = require("node:assert/strict");
const { DurableWorkerDaemon } = require("../dist/system-workers/durable-worker-daemon");

const emptyBatch = { claimed:0, published:0, retried:0, deadLettered:0 };

test("daemon refreshes its short-lived credential for every batch and stops on cancellation", async () => {
  const controller = new AbortController();
  const credentials = [];
  const batches = [];
  const daemon = new DurableWorkerDaemon(
    { dispatchBatch: async credential => { batches.push(credential); if (batches.length === 2) controller.abort(); return emptyBatch; } },
    { getCredential: async () => { const credential = "signed-" + (credentials.length + 1); credentials.push(credential); return credential; } },
    { batchSize:5, idleDelayMs:5_000, activeDelayMs:0, maximumConsecutiveFailures:3, maximumBackoffMs:1_000 }
  );
  await daemon.run(controller.signal);
  assert.deepEqual(credentials, ["signed-1", "signed-2"]);
  assert.deepEqual(batches, credentials);
});

test("daemon fails closed after its configured consecutive failure limit", async () => {
  const failure = new Error("dispatch unavailable");
  const failures = [];
  const daemon = new DurableWorkerDaemon(
    { dispatchBatch: async () => { throw failure; } },
    { getCredential: async () => "signed-worker-credential" },
    { batchSize:10, idleDelayMs:1_000, activeDelayMs:0, maximumConsecutiveFailures:2, maximumBackoffMs:1_000,
      onFailure: count => failures.push(count) }
  );
  await assert.rejects(daemon.run(new AbortController().signal), error => error === failure);
  assert.deepEqual(failures, [1,2]);
});

test("daemon rejects invalid operational bounds before starting", () => {
  assert.throws(() => new DurableWorkerDaemon(
    { dispatchBatch: async () => emptyBatch },
    { getCredential: async () => "credential" },
    { batchSize:101, idleDelayMs:5_000, activeDelayMs:0, maximumConsecutiveFailures:3, maximumBackoffMs:1_000 }
  ), /batchSize/);
});

test("daemon rejects an invalid credential without invoking the queue runner", async () => {
  let dispatches = 0;
  const daemon = new DurableWorkerDaemon(
    { dispatchBatch: async () => { dispatches += 1; return emptyBatch; } },
    { getCredential: async () => " credential " },
    { batchSize:10, idleDelayMs:5_000, activeDelayMs:0, maximumConsecutiveFailures:1, maximumBackoffMs:1_000 }
  );
  await assert.rejects(daemon.run(new AbortController().signal), /invalid credential/);
  assert.equal(dispatches, 0);
});

test("daemon does not claim another batch when shutdown occurs during credential lookup", async () => {
  const controller = new AbortController();
  let resolveCredential;
  let dispatches = 0;
  let credentialLookupStarted;
  const started = new Promise(resolve => { credentialLookupStarted = resolve; });
  const pendingCredential = new Promise(resolve => { resolveCredential = resolve; });
  const daemon = new DurableWorkerDaemon(
    { dispatchBatch: async () => { dispatches += 1; return emptyBatch; } },
    { getCredential: async () => { credentialLookupStarted(); return pendingCredential; } },
    { batchSize:5, idleDelayMs:1_000, activeDelayMs:0, maximumConsecutiveFailures:1, maximumBackoffMs:1_000 }
  );
  const running = daemon.run(controller.signal);
  await started;
  controller.abort();
  resolveCredential("signed-worker-credential");
  await running;
  assert.equal(dispatches, 0);
});
