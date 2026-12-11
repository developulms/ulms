import test from "node:test";
import assert from "node:assert/strict";
import { applyWorkspacePreferences, DEFAULT_WORKSPACE_PREFERENCES, normalizeWorkspacePreferences, readWorkspacePreferences, writeWorkspacePreferences } from "./workspace-preferences.mjs";
function memoryStorage(initial = {}) { const values = new Map(Object.entries(initial)); return { getItem(key) { return values.has(key) ? values.get(key) : null; }, setItem(key, value) { values.set(key, String(value)); } }; }
test("defaults safely and normalizes unknown preference values", () => {
 assert.deepEqual(normalizeWorkspacePreferences(null), DEFAULT_WORKSPACE_PREFERENCES);
 assert.deepEqual(normalizeWorkspacePreferences({ density: "unknown", reduceMotion: "yes" }), { density: "comfortable", reduceMotion: false });
 assert.deepEqual(normalizeWorkspacePreferences({ density: "compact", reduceMotion: true }), { density: "compact", reduceMotion: true });
});
test("reads and writes versioned device-local preferences", () => {
 const storage = memoryStorage(); assert.deepEqual(readWorkspacePreferences(storage), DEFAULT_WORKSPACE_PREFERENCES);
 assert.equal(writeWorkspacePreferences(storage, { density: "compact", reduceMotion: true }), true);
 assert.deepEqual(readWorkspacePreferences(storage), { density: "compact", reduceMotion: true });
});
test("falls back safely when browser storage is unavailable or malformed", () => {
 assert.deepEqual(readWorkspacePreferences({ getItem() { throw new Error("blocked"); } }), DEFAULT_WORKSPACE_PREFERENCES);
 assert.deepEqual(readWorkspacePreferences({ getItem() { return "{bad json"; } }), DEFAULT_WORKSPACE_PREFERENCES);
 assert.equal(writeWorkspacePreferences({ setItem() { throw new Error("quota"); } }, DEFAULT_WORKSPACE_PREFERENCES), false);
});
test("applies normalized preferences to root data attributes", () => {
 const root = { dataset: {} }; applyWorkspacePreferences(root, { density: "compact", reduceMotion: true });
 assert.deepEqual(root.dataset, { ulmsDensity: "compact", ulmsMotion: "reduced" });
 applyWorkspacePreferences(root, DEFAULT_WORKSPACE_PREFERENCES);
 assert.deepEqual(root.dataset, { ulmsDensity: "comfortable", ulmsMotion: "full" });
});
