import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Gradebook exposes submission only for open assessments and locks submitted assessment actions", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('item.status === "open" ? <button type="button" className="text-button" disabled={saving} onClick={() => void submitAssessment(item)}>Submit for moderation</button>'));
  assert.ok(source.includes('item.status === "submitted" ? <span className="muted">Awaiting independent moderation</span>'));
});

test("submission uses the tenant-authenticated API, explicit confirmation and validates the response", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('"/assessments/" + encodeURIComponent(assessment._id) + "/submit"'));
  assert.ok(source.includes('if (!window.confirm("Submit " + assessment.name + " for independent moderation? The saved scores will be locked.")) return;'));
  assert.ok(source.includes('(result as { status?: unknown }).status !== "submitted"'));
  assert.ok(source.includes('await loadAssessments(loadedOffering)'));
  assert.ok(source.includes("Every active enrollment has a saved score"));
});
