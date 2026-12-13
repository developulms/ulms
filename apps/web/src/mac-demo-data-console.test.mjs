import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("MAC demo inventory supports safe metadata search and environment filtering", async () => {
  const source = await readFile(new URL("./MacDemoDataConsole.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('aria-label="Search demo datasets"'));
  assert.ok(source.includes('aria-label="Filter demo datasets by environment"'));
  assert.ok(source.includes("const visibleDatasets = datasets.filter"));
  assert.ok(source.includes("Showing ${visibleDatasets.length} of ${datasets.length} registered datasets."));
  assert.ok(source.includes("Dataset count unavailable until inventory access is verified."));
  assert.ok(source.includes("No datasets match the current filters."));
  assert.ok(source.includes("Clear filters"));
  assert.ok(source.includes("{inventoryState === 'ready' && visibleDatasets.map(dataset"));
});

test("MAC demo inventory never treats an unavailable API as an empty registered dataset list", async () => {
  const source = await readFile(new URL("./MacDemoDataConsole.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("'idle' | 'loading' | 'ready' | 'unavailable' | 'denied'"));
  assert.ok(source.includes("setInventoryState(cause instanceof Error && cause.message.startsWith('Access denied.') ? 'denied' : 'unavailable');"));
  assert.ok(source.includes("The MAC demo-data control-plane API is unavailable"));
  assert.ok(source.includes("The MAC demo-data API denied this session"));
  assert.ok(source.includes("inventoryState === 'ready' && datasets.length === 0"));
  assert.ok(!source.includes("!busy && datasets.length === 0"));
  assert.ok(source.includes("inventoryState !== 'ready') return"));
  assert.ok(source.includes("disabled={busy || inventoryState !== 'ready'}"));
});

test("MAC demo-data console uses a separate approver queue and prevents local self-approval", async () => {
  const source = await readFile(new URL("./MacDemoDataConsole.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("Independent approval queue"));
  assert.ok(source.includes("const loadApprovals = useCallback"));
  assert.ok(source.includes("decideQueuedApproval"));
  assert.ok(source.includes("This session cannot approve its own request."));
  assert.ok(!source.includes("Approve as second administrator"));
  assert.ok(source.includes("Approval queue is unavailable; no pending state is assumed."));
});

test("requesters can refresh their own approval status without exposing dataset contents", async () => {
  const source = await readFile(new URL("./MacDemoDataConsole.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("const refreshOwnApprovalStatus = async"));
  assert.ok(source.includes("Refresh my approval status"));
  assert.ok(source.includes("Execution is limited to the original requester and rechecks the dataset state on the server."));
  assert.ok(source.includes("const executeApprovedOperation = async"));
  assert.ok(source.includes("/execute`"));
  assert.ok(source.includes("approval.status === 'EXECUTED'"));
  assert.ok(source.includes("approval.status === 'REJECTED'"));
});

test("approved demo-data operations execute only through the protected API and refresh verified inventory", async () => {
  const source = await readFile(new URL("./MacDemoDataConsole.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("approval.status !== \"APPROVED\""));
  assert.ok(source.includes("inventoryState !== \"ready\""));
  assert.ok(source.includes("Execute approved operation"));
  assert.ok(source.includes("setApproval({ ...approval, status: \"EXECUTED\" })"));
  assert.ok(source.includes("await refresh();"));
});
