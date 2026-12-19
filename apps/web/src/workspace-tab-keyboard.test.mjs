import test from "node:test";
import assert from "node:assert/strict";
import { getWorkspaceTabKeyboardTarget, getWorkspaceTabCloseFocusTarget } from "./workspace-tab-keyboard.mjs";

test("workspace tabs navigate with arrows and wrap at either end", () => {
  const tabs = ["overview", "mac", "mad"];
  assert.equal(getWorkspaceTabKeyboardTarget(tabs, "mac", "ArrowRight"), "mad");
  assert.equal(getWorkspaceTabKeyboardTarget(tabs, "overview", "ArrowLeft"), "mad");
});

test("workspace tabs support Home and End navigation", () => {
  const tabs = ["overview", "mac", "mad"];
  assert.equal(getWorkspaceTabKeyboardTarget(tabs, "mad", "Home"), "overview");
  assert.equal(getWorkspaceTabKeyboardTarget(tabs, "overview", "End"), "mad");
});

test("unsupported keys, empty tabs and unknown active tabs are ignored", () => {
  assert.equal(getWorkspaceTabKeyboardTarget(["mac"], "mac", "Enter"), undefined);
  assert.equal(getWorkspaceTabKeyboardTarget([], "mac", "Home"), undefined);
  assert.equal(getWorkspaceTabKeyboardTarget(["mac"], "missing", "ArrowRight"), undefined);
});

test("closing a workspace tab preserves focus on a surviving tab", () => {
  const tabs = ["overview", "mac", "mad"];
  
  assert.equal(getWorkspaceTabCloseFocusTarget(tabs, "mac", "mac"), "mad");
  assert.equal(getWorkspaceTabCloseFocusTarget(tabs, "mad", "mad"), "mac");
  assert.equal(getWorkspaceTabCloseFocusTarget(tabs, "mad", "mac"), "mad");
  assert.equal(getWorkspaceTabCloseFocusTarget(tabs, "mac", "missing"), undefined);
  assert.equal(getWorkspaceTabCloseFocusTarget(["mac"], "mac", "mac"), undefined);
  assert.equal(getWorkspaceTabCloseFocusTarget([], "mac", "mac"), undefined);
   });
  

