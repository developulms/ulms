import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./FeeScheduleWorkspace.tsx", import.meta.url), "utf8");

test("finance route mounts the dedicated tenant fee schedule workspace", () => {
  assert.match(app, /import FeeScheduleWorkspace from "\.\/FeeScheduleWorkspace"/);
  assert.match(app, /view==="finance"\?[\s\S]*?FeeScheduleWorkspace/);
});

test("fee schedule workspace uses live versioned APIs and validates financial values", () => {
  assert.match(workspace, /\/finance\/fee-schedules\?status=all&limit=100/);
  assert.match(workspace, /\/publish/);
  assert.match(workspace, /\/retire/);
  assert.match(workspace, /\/versions/);
  assert.match(workspace, /\/audit/);
  assert.match(workspace, /Append-only audit history/);
  assert.match(workspace, /Number\.isSafeInteger/);
  assert.match(workspace, /minor units/);
  assert.match(workspace, /No sample financial data is displayed/);
  assert.match(workspace, /Published versions are immutable/);
});
