const test = require("node:test");
const assert = require("node:assert/strict");
const { OutboxDispatcher } = require("../dist/events/outbox.dispatcher");

function event(id, attempts = 1) {
  return { _id: id, attempts, eventType: "academic.calendar.created" };
}

test("dispatchBatch publishes claimed events and acknowledges only successful deliveries", async () => {
  const claimed = [event("evt-1"), event("evt-2"), null];
  const published = [];
  const acknowledged = [];
  const repository = {
    claimNext: async () => claimed.shift(),
    markPublished: async (id, owner) => acknowledged.push({ id, owner }),
    markFailed: async () => { throw new Error("must not fail"); }
  };
  const transport = { publish: async (item) => published.push(item._id) };
  const dispatcher = new OutboxDispatcher(repository, transport);

  const result = await dispatcher.dispatchBatch(5);

  assert.deepEqual(result, { claimed: 2, published: 2, retried: 0, deadLettered: 0 });
  assert.deepEqual(published, ["evt-1", "evt-2"]);
  assert.deepEqual(acknowledged.map((item) => item.id), ["evt-1", "evt-2"]);
  assert.ok(acknowledged.every((item) => typeof item.owner === "string" && item.owner.length > 0));
});

test("dispatchBatch records transport failures for retry or dead-letter", async () => {
  const claimed = [event("evt-retry", 2), event("evt-dead", 12), null];
  const failures = [];
  const repository = {
    claimNext: async () => claimed.shift(),
    markPublished: async () => { throw new Error("must not acknowledge failed publish"); },
    markFailed: async (item, owner, error) => {
      failures.push({ id: item._id, owner, message: error.message });
      return item.attempts >= 12 ? "dead-letter" : "retry";
    }
  };
  const transport = { publish: async () => { throw new Error("transport unavailable"); } };
  const dispatcher = new OutboxDispatcher(repository, transport);

  const result = await dispatcher.dispatchBatch(2);

  assert.deepEqual(result, { claimed: 2, published: 0, retried: 1, deadLettered: 1 });
  assert.deepEqual(failures.map((item) => item.id), ["evt-retry", "evt-dead"]);
  assert.ok(failures.every((item) => item.message === "transport unavailable"));
});

test("dispatchBatch validates its batch size before claiming events", async () => {
  let claims = 0;
  const dispatcher = new OutboxDispatcher(
    { claimNext: async () => { claims += 1; return null; } },
    { publish: async () => {} }
  );

  await assert.rejects(dispatcher.dispatchBatch(0), /limit must be between 1 and 100/);
  await assert.rejects(dispatcher.dispatchBatch(101), /limit must be between 1 and 100/);
  assert.equal(claims, 0);
});
