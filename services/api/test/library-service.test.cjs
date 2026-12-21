const test = require("node:test");
const assert = require("node:assert/strict");
const { LibraryService } = require("../dist/library/library.service");

function createHarness() {
  const calls = { inserted: [], events: [], filter: null, allowed: [] };
  const collection = {
    insertOne: async (document) => { calls.inserted.push(document); },
    find: (filter) => {
      calls.filter = filter;
      return { sort: () => ({ limit: () => ({ toArray: async () => [] }) }) };
    }
  };
  const service = new LibraryService(
    { withTransaction: async (callback) => callback({ transaction: true }) },
    { require: () => ({ tenantId: "tenant-a", subjectId: "user-a" }) },
    { assertCurrentAllowed: (_resource, action) => calls.allowed.push(action) },
    { append: async (event) => calls.events.push(event) },
    { forCollection: () => collection }
  );
  return { service, calls };
}

test("create writes tenant-owned catalog record and outbox event in one transaction", async () => {
  const { service, calls } = createHarness();
  const result = await service.create({
    accessionNumber: "LIB-0001", title: "Distributed Systems", creators: ["A. Author"],
    materialType: "book", subjects: ["Computer science"], publicationYear: 2024
  });
  assert.equal(result.tenantId, "tenant-a");
  assert.equal(result.createdBy, "user-a");
  assert.equal(calls.inserted.length, 1);
  assert.equal(calls.inserted[0].accessionNumber, "LIB-0001");
  assert.deepEqual(calls.events.map(event => event.eventType), ["library.catalog.record.created"]);
  assert.deepEqual(calls.allowed, ["library.catalog.create"]);
});

test("create rejects invalid material types before persistence", async () => {
  const { service, calls } = createHarness();
  await assert.rejects(service.create({
    accessionNumber: "LIB-0002", title: "Invalid", creators: [], materialType: "unknown"
  }), /Creators|material type/i);
  assert.equal(calls.inserted.length, 0);
  assert.equal(calls.events.length, 0);
});

test("list escapes user search text and scopes reads through tenant collection", async () => {
  const { service, calls } = createHarness();
  await service.list({ query: "C++ (guide)", materialType: "book", limit: "20" });
  assert.equal(calls.allowed[0], "library.catalog.read");
  assert.equal(calls.filter.materialType, "book");
  assert.equal(calls.filter.status, "active");
  assert.equal(calls.filter.$or[0].title.$regex, "C\\+\\+ \\(guide\\)");
});
