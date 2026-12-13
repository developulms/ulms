import test from "node:test";
import assert from "node:assert/strict";
import { getNextWorkspaceTabId } from "./workspace-tab-navigation.mjs";

const enabled = ["overview", "workflows", "modules", "governance"];

test("ArrowRight advances to the next enabled tab", () => {
  assert.equal(getNextWorkspaceTabId(enabled, "overview", "ArrowRight"), "workflows");
});

test("ArrowLeft moves to the previous enabled tab", () => {
  assert.equal(getNextWorkspaceTabId(enabled, "modules", "ArrowLeft"), "workflows");
});

test("arrow navigation wraps at both ends", () => {
  assert.equal(getNextWorkspaceTabId(enabled, "governance", "ArrowRight"), "overview");
  assert.equal(getNextWorkspaceTabId(enabled, "overview", "ArrowLeft"), "governance");
});

test("Home and End move to the first and last enabled tabs", () => {
  assert.equal(getNextWorkspaceTabId(enabled, "modules", "Home"), "overview");
  assert.equal(getNextWorkspaceTabId(enabled, "overview", "End"), "governance");
});

test("disabled tabs are excluded by the caller-provided enabled sequence", () => {
  const enabledWithDisabledBetween = ["overview", "governance"];
  assert.equal(getNextWorkspaceTabId(enabledWithDisabledBetween, "overview", "ArrowRight"), "governance");
});

test("unsupported keys and empty tab sequences do not change selection", () => {
  assert.equal(getNextWorkspaceTabId(enabled, "overview", "Enter"), null);
  assert.equal(getNextWorkspaceTabId([], "overview", "ArrowRight"), null);
});
