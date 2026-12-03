const test = require("node:test");
const assert = require("node:assert/strict");
const { OutboxRepository } = require("../dist/events/outbox.repository");

function repositoryWith(collection) {
  return new OutboxRepository({ db: { collection: (name) => {
    assert.equal(name, "outbox_events");
    return collection;
  } } });
}

test("claimNext atomically claims one due event with a bounded lease", async () => {
  let query;
  let update;
  let options;
  const event = { _id: "evt-1", attempts: 1, status: "processing" };
  const repository = repositoryWith({
    findOneAndUpdate: async (q, u, o) => {
      query = q;
      update = u;
      options = o;
      return event;
    }
  });

  assert.equal(await repository.claimNext("worker-a", 30_000), event);
  assert.deepEqual(query.$or.map((item) => Object.keys(item)[0]), ["status", "status", "status"]);
  assert.deepEqual(update.$inc, { attempts: 1 });
  assert.equal(update.$set.leaseOwner, "worker-a");
  assert.equal(options.returnDocument, "after");
  assert.equal(options.sort.availableAt, 1);
});

test("markPublished acknowledges only an event owned by the worker lease", async () => {
  let query;
  let update;
  const repository = repositoryWith({
    updateOne: async (q, u) => {
      query = q;
      update = u;
      return { modifiedCount: 1 };
    }
  });

  await repository.markPublished("evt-1", "worker-a");
  assert.deepEqual(query, { _id: "evt-1", status: "processing", leaseOwner: "worker-a" });
  assert.equal(update.$set.status, "published");
  assert.ok(update.$set.publishedAt instanceof Date);
});

test("markFailed schedules bounded retries and dead-letters exhausted events", async () => {
  const updates = [];
  const repository = repositoryWith({
    updateOne: async (q, u) => {
      updates.push({ q, u });
      return { modifiedCount: 1 };
    }
  });
  const base = { _id: "evt-1", attempts: 2 };

  assert.equal(await repository.markFailed(base, "worker-a", new Error("temporary")), "retry");
  assert.equal(updates[0].u.$set.status, "retry");
  assert.ok(updates[0].u.$set.availableAt > new Date());

  assert.equal(await repository.markFailed({ ...base, attempts: 12 }, "worker-a", new Error("permanent")), "dead-letter");
  assert.equal(updates[1].u.$set.status, "dead-letter");
});

test("claimNext rejects invalid lease parameters", async () => {
  const repository = repositoryWith({});
  await assert.rejects(repository.claimNext("", 30_000), /lease owner and duration are invalid/);
  await assert.rejects(repository.claimNext("worker-a", 100), /lease owner and duration are invalid/);
});
