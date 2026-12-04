const test = require("node:test");
const assert = require("node:assert/strict");
const { OutboxDispatcher } = require("../dist/events/outbox.dispatcher");

const event = { _id: "evt-1", tenantId: "tenant-a", attempts: 1 };

function makeDispatcher({ publish, markPublished, markFailed }) {
  let claims = 0;
  const repository = {
    claimNext: async () => claims++ === 0 ? event : null,
    markPublished,
    markFailed
  };
  return new OutboxDispatcher(repository, { publish });
}

test("acknowledgement failure is propagated without marking a successfully published event failed", async () => {
  let failedCalls = 0;
  const dispatcher = makeDispatcher({
    publish: async () => {},
    markPublished: async () => { throw new Error("acknowledgement unavailable"); },
    markFailed: async () => { failedCalls += 1; return "retry"; }
  });

  await assert.rejects(dispatcher.dispatchBatch(1), /acknowledgement unavailable/);
  assert.equal(failedCalls, 0);
});

test("transport failure is recorded as retry and dispatch continues", async () => {
  let failedCalls = 0;
  const dispatcher = makeDispatcher({
    publish: async () => { throw new Error("transport unavailable"); },
    markPublished: async () => { throw new Error("must not acknowledge"); },
    markFailed: async (_event, _owner, error) => {
      failedCalls += 1;
      assert.match(error.message, /transport unavailable/);
      return "retry";
    }
  });

  assert.deepEqual(await dispatcher.dispatchBatch(1), {
    claimed: 1, published: 0, retried: 1, deadLettered: 0
  });
  assert.equal(failedCalls, 1);
});

test("dispatch batch limit is bounded", async () => {
  const dispatcher = makeDispatcher({
    publish: async () => {},
    markPublished: async () => {},
    markFailed: async () => "retry"
  });
  await assert.rejects(dispatcher.dispatchBatch(0), /between 1 and 100/);
  await assert.rejects(dispatcher.dispatchBatch(101), /between 1 and 100/);
});
