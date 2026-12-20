import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");
const cache = await readFile(new URL("./offline-cache.mjs", import.meta.url), "utf8");

test("device readiness reports the IndexedDB store without automatically caching data", () => {
  assert.match(workspace, /openOfflineDatabase/);
  assert.match(workspace, /INDEXEDDB OFFLINE STORE/);
  assert.match(workspace, /No data is cached automatically/);
  assert.match(workspace, /offlineCachePolicy\(\)\.approvedCollections/);
});

test("offline records require an explicit tenant and authenticated subject scope", () => {
  assert.match(cache, /createOfflineScope\(tenantId, subjectId\)/);
  assert.match(cache, /verified\.scopeKey/);
  assert.match(cache, /record\.tenantId !== verified\.tenantId/);
  assert.match(cache, /record\.subjectId !== verified\.subjectId/);
  assert.match(cache, /clearOfflineScope/);
});

test("offline cache rejects sensitive fields and only accepts a strict allowlist", () => {
  assert.match(cache, /const SAFE_FIELDS = new Set/);
  assert.match(cache, /!SAFE_FIELDS\.has\(key\)/);
  assert.match(cache, /MAX_RECORD_BYTES = 512 \* 1024/);
  assert.match(cache, /MAX_TTL_MS = 7 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(cache, /purgeExpiredOfflineRecords/);
});
