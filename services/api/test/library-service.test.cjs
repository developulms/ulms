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

test("create rejects caller-controlled tenant fields, accessors and proxy-backed records", async () => {
  const { service, calls } = createHarness();
  const valid = { accessionNumber: "LIB-0003", title: "Safe", creators: ["Author"], materialType: "book" };
  await assert.rejects(service.create({ ...valid, tenantId: "tenant-b" }), /unsupported fields/i);
  const accessor = { ...valid };
  Object.defineProperty(accessor, "title", { enumerable: true, get() { throw new Error("getter executed"); } });
  await assert.rejects(service.create(accessor), /data properties/i);
  const proxied = new Proxy(valid, { ownKeys() { throw new Error("proxy trap executed"); } });
  await assert.rejects(service.create(proxied), /plain catalog record/i);
  assert.equal(calls.inserted.length, 0);
  assert.equal(calls.events.length, 0);
});

test("create rejects sparse, accessor-backed and proxy-backed catalog arrays", async () => {
  const { service, calls } = createHarness();
  const sparse = new Array(1);
  await assert.rejects(service.create({ accessionNumber: "LIB-0004", title: "Sparse", creators: sparse, materialType: "book" }), /dense array/i);
  const accessor = ["Author"];
  Object.defineProperty(accessor, "0", { enumerable: true, get() { throw new Error("array getter executed"); } });
  await assert.rejects(service.create({ accessionNumber: "LIB-0005", title: "Accessor", creators: accessor, materialType: "book" }), /dense array|bounded non-empty text values/i);
  const proxied = new Proxy(["Author"], { get() { throw new Error("proxy trap executed"); } });
  await assert.rejects(service.create({ accessionNumber: "LIB-0006", title: "Proxy", creators: proxied, materialType: "book" }), /plain array/i);
  assert.equal(calls.inserted.length, 0);
  assert.equal(calls.events.length, 0);
});

test("create validates ISBN-10 and ISBN-13 checksums and stores canonical values", async () => {
  const { service, calls } = createHarness();
  const valid10 = await service.create({
    accessionNumber: "LIB-0010", title: "ISBN-10", creators: ["Author"], materialType: "book", isbn: "0-306-40615-2"
  });
  const valid13 = await service.create({
    accessionNumber: "LIB-0011", title: "ISBN-13", creators: ["Author"], materialType: "book", isbn: "978-0-306-40615-7"
  });
  assert.equal(valid10.isbn, "0306406152");
  assert.equal(valid13.isbn, "9780306406157");
  for (const isbn of ["0306406153", "9780306406158", "1234567890", "978030640615", ""]) {
    await assert.rejects(service.create({
      accessionNumber: "LIB-0012", title: "Invalid ISBN", creators: ["Author"], materialType: "book", isbn
    }), /ISBN-10 or ISBN-13 checksum/i);
  }
  assert.equal(calls.inserted.length, 2);
});

test("create rejects duplicate creators and subjects after normalization", async () => {
  const { service, calls } = createHarness();
  await assert.rejects(service.create({
    accessionNumber: "LIB-0013", title: "Duplicate creators", creators: ["A. Author", " a. author "], materialType: "book"
  }), /duplicate values/i);
  await assert.rejects(service.create({
    accessionNumber: "LIB-0014", title: "Duplicate subjects", creators: ["A. Author"], subjects: ["Networks", "networks"], materialType: "book"
  }), /duplicate values/i);
  assert.equal(calls.inserted.length, 0);
  assert.equal(calls.events.length, 0);
});

test("create enforces the persisted subject-length limit before writing", async () => {
  const { service, calls } = createHarness();
  await assert.rejects(service.create({
    accessionNumber: "LIB-0015", title: "Bounded subjects", creators: ["Author"],
    materialType: "book", subjects: ["S".repeat(81)]
  }), /Subjects.*bounded non-empty text values/i);
  assert.equal(calls.inserted.length, 0);
  assert.equal(calls.events.length, 0);
});


test("create accepts a subject at the exact persisted 80-character boundary", async () => {
  const { service, calls } = createHarness();
  const subject = "S".repeat(80);
  const result = await service.create({
    accessionNumber: "LIB-0016", title: "Boundary subject", creators: ["Author"],
    materialType: "book", subjects: [subject]
  });
  assert.deepEqual(result.subjects, [subject]);
  assert.equal(calls.inserted.length, 1);
  assert.equal(calls.events.length, 1);
});
