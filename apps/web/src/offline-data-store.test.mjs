import test from "node:test";
import assert from "node:assert/strict";
import { createOfflineDataStore } from "./offline-data-store.mjs";

class FakeRequest {
  result;
  error;
  onsuccess;
  onerror;
  onupgradeneeded;
  onblocked;
}
class FakeStore {
  constructor(rows) { this.rows = rows; }
  put(row) { this.rows.set(row.id, structuredClone(row)); return this.request(row); }
  get(id) { return this.request(this.rows.get(id) ? structuredClone(this.rows.get(id)) : undefined); }
  delete(id) { this.rows.delete(id); return this.request(undefined); }
  index(name) {
    assert.equal(name, "scope");
    return { getAll: scope => this.request([...this.rows.values()].filter(row => row.scope === scope).map(row => structuredClone(row))) };
  }
  request(result) {
    const request = new FakeRequest();
    request.result = result;
    setTimeout(() => request.onsuccess?.(), 0);
    return request;
  }
}
class FakeDatabase {
  constructor() { this.rows = new Map(); this.objectStoreNames = { contains: name => name === "records" }; }
  createObjectStore() { return new FakeStore(this.rows); }
  transaction() {
    const store = new FakeStore(this.rows);
    const transaction = { error: null, objectStore: () => store, oncomplete: null, onabort: null, onerror: null };
    const original = store.request.bind(store);
    store.request = result => {
      const request = original(result);
      setTimeout(() => transaction.oncomplete?.(), 10);
      return request;
    };
    return transaction;
  }
  close() {}
}
class FakeIndexedDB {
  database = new FakeDatabase();
  open() {
    const request = new FakeRequest();
    setTimeout(() => { request.result = this.database; request.onupgradeneeded?.(); request.onsuccess?.(); }, 0);
    return request;
  }
}
const identityA = { tenantId: "university-a", subjectId: "user-1" };
const identityB = { tenantId: "university-b", subjectId: "user-1" };

test("IndexedDB data is partitioned by both tenant and authenticated subject", async () => {
  const indexedDB = new FakeIndexedDB();
  const a = createOfflineDataStore(identityA, { indexedDB, now: () => 10000 });
  const b = createOfflineDataStore(identityB, { indexedDB, now: () => 10000 });
  await a.put("published-course-material", "course-1", { title: "Public course guide", body: "Welcome" });
  assert.equal((await a.get("published-course-material", "course-1"))?.payload.title, "Public course guide");
  assert.equal(await b.get("published-course-material", "course-1"), null);
  await a.close(); await b.close();
});

test("offline identity is snapshotted from exact own data properties without executing accessors", () => {
  let getterCalls = 0;
  const accessorIdentity = { subjectId: "user-1" };
  Object.defineProperty(accessorIdentity, "tenantId", {
    enumerable: true,
    get() { getterCalls += 1; throw new Error("identity getter must not execute"); }
  });
  assert.throws(() => createOfflineDataStore(accessorIdentity, { indexedDB: new FakeIndexedDB() }), /data properties/);
  assert.equal(getterCalls, 0);

  const hiddenIdentity = { tenantId: "university-a" };
  Object.defineProperty(hiddenIdentity, "subjectId", { value: "user-1", enumerable: false });
  assert.throws(() => createOfflineDataStore(hiddenIdentity), /data properties/);

  const symbolIdentity = { tenantId: "university-a", subjectId: "user-1", [Symbol("extra")]: "unexpected" };
  assert.throws(() => createOfflineDataStore(symbolIdentity), /only tenant and subject/);

  assert.throws(() => createOfflineDataStore(Object.assign(Object.create({ tenantId: "university-a" }), { subjectId: "user-1" })), /authenticated tenant and subject/);
});

test("offline store identity cannot be retargeted by later caller mutation", async () => {
  const identity = { tenantId: "university-a", subjectId: "user-1" };
  const indexedDB = new FakeIndexedDB();
  const originalScope = createOfflineDataStore(identity, { indexedDB, now: () => 10000 });
  identity.tenantId = "university-b";
  identity.subjectId = "user-2";
  await originalScope.put("public-notice", "notice-1", { title: "Campus closure" });
  assert.equal((await originalScope.get("public-notice", "notice-1"))?.payload.title, "Campus closure");
  const stored = [...indexedDB.database.rows.values()][0];
  assert.equal(stored.tenantId, "university-a");
  assert.equal(stored.subjectId, "user-1");
  assert.equal(stored.scope, "university-a\\u0000user-1");
  const changedScope = createOfflineDataStore(identity, { indexedDB, now: () => 10000 });
  assert.equal(await changedScope.get("public-notice", "notice-1"), null);
  await originalScope.close();
  await changedScope.close();
});

test("only approved non-sensitive categories and payload fields can be persisted", async () => {
  const store = createOfflineDataStore(identityA, { indexedDB: new FakeIndexedDB() });
  await assert.rejects(store.put("student-record", "1", { title: "x" }), /not approved/);
  await assert.rejects(store.put("public-notice", "1", { accessToken: "secret" }), /prohibited field/);
  await assert.rejects(store.put("public-notice", "1", { nested: { grades: [90] } }), /prohibited field/);
  const accessor = {};
  Object.defineProperty(accessor, "title", { enumerable: true, get() { throw new Error("must not execute"); } });
  await assert.rejects(store.put("public-notice", "2", accessor), /data properties/);
  await store.close();
});

test("expired records are not returned and clear removes only the current identity scope", async () => {
  let now = 10000;
  const indexedDB = new FakeIndexedDB();
  const a = createOfflineDataStore(identityA, { indexedDB, now: () => now });
  const b = createOfflineDataStore(identityB, { indexedDB, now: () => now });
  await a.put("public-notice", "notice-1", { title: "Campus closure" }, 1000);
  await b.put("public-notice", "notice-1", { title: "Other campus" }, 5000);
  now = 12000;
  assert.equal(await a.get("public-notice", "notice-1"), null);
  assert.equal((await b.list("public-notice")).length, 1);
  assert.equal(await b.clear(), 1);
  assert.equal((await a.list("public-notice")).length, 0);
  await a.close(); await b.close();
});

test("offline records reject invalid identity, oversized payloads and excessive retention", async () => {
  assert.throws(() => createOfflineDataStore({ tenantId: " ", subjectId: "user" }), /tenant identifier/);
  const store = createOfflineDataStore(identityA, { indexedDB: new FakeIndexedDB() });
  await assert.rejects(store.put("public-notice", "1", { title: "x" }, 31 * 24 * 60 * 60 * 1000), /thirty days/);
  await assert.rejects(store.put("public-notice", "2", { body: "x".repeat(300000) }), /256 KiB/);
  await store.close();
});
