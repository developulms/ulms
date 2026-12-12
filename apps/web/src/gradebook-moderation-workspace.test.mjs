import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("moderation workspace exposes approve and return actions only for submitted assessments", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('items.filter(item => item.status === "submitted").map(item => ('));
  assert.ok(source.includes('onClick={() => void decideModeration(item, "approve")}'));
  assert.ok(source.includes('onClick={() => void decideModeration(item, "return")}'));
  assert.ok(source.includes('"/moderate"'));
  assert.ok(source.includes("expectedUpdatedAt: assessment.updatedAt"));
});

test("return requires a reason and reopened work is limited by the API to the original submitter", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("A return reason between 10 and 2000 characters is required."));
  assert.ok(source.includes('items.filter(item => item.status === "rejected").map(item => ('));
  assert.ok(source.includes('onClick={() => void reopenReturnedAssessment(item)}'));
  assert.ok(source.includes('"/reopen"'));
  assert.ok(source.includes("Only the original submitter may reopen returned work"));
});

test("moderation history is loaded and validated before display", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("isModerationHistoryList(result, loadedOffering, assessment._id)"));
  assert.ok(source.includes('"/moderation-history"'));
  assert.ok(source.includes('aria-label="Immutable moderation decision history"'));
  assert.ok(source.includes('entry.decision === "returned" ?'));
  assert.ok(source.includes("Reopened for correction"));
});
