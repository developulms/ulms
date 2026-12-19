import test from "node:test";
import assert from "node:assert/strict";
import { addWorkspaceTab, closeWorkspaceTab } from "./workspace-tabs.mjs";

test("opening an existing workspace does not duplicate its tab", () => {
  assert.deepEqual(addWorkspaceTab(["overview", "mac"], "mac"), ["overview", "mac"]);
  assert.deepEqual(addWorkspaceTab(["overview"], "mad"), ["overview", "mad"]);
});

test("closing an inactive tab preserves the active workspace", () => {
  assert.deepEqual(closeWorkspaceTab(["overview", "mac", "mad"], "mad", "mac"), {
    openTabs: ["overview", "mad"], active: "mad",
  });
});

test("closing the active tab selects the adjacent remaining workspace", () => {
  assert.deepEqual(closeWorkspaceTab(["overview", "mac", "mad"], "mac", "mac"), {
    openTabs: ["overview", "mad"], active: "mad",
  });
});

test("the final open workspace cannot be closed", () => {
  const tabs = ["mac"];
  assert.deepEqual(closeWorkspaceTab(tabs, "mac", "mac"), { openTabs: tabs, active: "mac" });
});
