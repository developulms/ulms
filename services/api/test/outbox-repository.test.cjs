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
  assert.ok(update.$set.leaseUntil - update.$set.updatedAt <= 30_000);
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

test("markFailed stores no raw provider error details", async () => {
  let update;
  const repository = repositoryWith({
    updateOne: async (_q, u) => {
      update = u;
      return { modifiedCount: 1 };
    }
  });
  const secret = "Bearer highly-sensitive-token";
  assert.equal(await repository.markFailed({ _id: "evt-1", attempts: 2 }, "worker-a", new Error(secret)), "retry");
  assert.equal(update.$set.status, "retry");
  assert.ok(update.$set.availableAt > new Date());
  assert.equal(update.$set.lastError.includes(secret), false);
  assert.match(update.$set.lastError, /sensitive provider details intentionally omitted/);
});

test("markFailed dead-letters exhausted events", async () => {
  let update;
  const repository = repositoryWith({
    updateOne: async (_q, u) => { update = u; return { modifiedCount: 1 }; }
  });
  assert.equal(await repository.markFailed({ _id: "evt-1", attempts: 12 }, "worker-a", new Error("permanent")), "dead-letter");
  assert.equal(update.$set.status, "dead-letter");
});

test("claimNext rejects invalid lease parameters", async () => {
  const repository = repositoryWith({});
  await assert.rejects(repository.claimNext("", 30_000), /lease owner and duration are invalid/);
  await assert.rejects(repository.claimNext("worker-a", 100), /lease owner and duration are invalid/);
  await assert.rejects(repository.claimNext("x".repeat(129), 30_000), /lease owner and duration are invalid/);
  await assert.rejects(repository.claimNext("worker-a", 3_600_001), /lease owner and duration are invalid/);
});
