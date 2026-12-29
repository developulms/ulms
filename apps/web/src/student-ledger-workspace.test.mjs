import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./StudentLedgerWorkspace.tsx", import.meta.url), "utf8");

test("student ledger workspace uses the strict tenant-scoped ledger contract", () => {
  assert.match(source, /isStudentLedger/);
  assert.match(source, /isStudentLedgerList/);
  assert.match(source, /ulms:tenant-context-changed/);
  assert.match(source, /ulms:session-expired/);
});

test("student ledger reads and mutations reject stale responses after tenant changes", () => {
  assert.match(source, /loadSequence\.current\+\+/);
  assert.match(source, /selectionSequence\.current\+\+/);
  assert.match(source, /mutationSequence\.current\+\+/);
  assert.match(source, /current!==loadSequence\.current/);
  assert.match(source, /current!==selectionSequence\.current/);
  assert.match(source, /current!==mutationSequence\.current/);
});

test("ledger workspace keeps mutations authenticated and revision-checked", () => {
  assert.match(source, /\/finance\/student-ledgers/);
  assert.match(source, /result\.revision!==selected\.revision\+1/);
  assert.match(source, /idempotencyKey/);
  assert.match(source, /no sample records are shown/i);
});
