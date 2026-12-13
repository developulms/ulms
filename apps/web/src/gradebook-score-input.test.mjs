import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildGradebookScorePayload } from "./gradebook-score-input.mjs";

test("normalizes valid integer and decimal scores with their optimistic revision", () => {
  assert.deepEqual(buildGradebookScorePayload(" 0 ", 100, "enrollment-1", 0), { score: 0, expectedRevision: 0 });
  assert.deepEqual(buildGradebookScorePayload("87.5", 100, "enrollment-1", 4), { score: 87.5, expectedRevision: 4 });
  assert.deepEqual(buildGradebookScorePayload(".25", 1, "enrollment-1", 2), { score: 0.25, expectedRevision: 2 });
});

test("rejects empty, malformed, non-finite, negative and over-maximum scores", () => {
  for (const raw of ["", " ", "abc", "Infinity", "NaN", "-1", "-0.1", "101", "0x10", "1e2"]) {
    assert.throws(() => buildGradebookScorePayload(raw, 100, "enrollment-1", 0), { message: "GRADEBOOK_SCORE_INVALID" });
  }
  assert.throws(() => buildGradebookScorePayload("1", 0, "enrollment-1", 0), { message: "GRADEBOOK_SCORE_INVALID" });
  assert.throws(() => buildGradebookScorePayload("1", Number.NaN, "enrollment-1", 0), { message: "GRADEBOOK_SCORE_INVALID" });
});

test("rejects malformed enrollment identifiers and invalid optimistic revisions", () => {
  assert.throws(() => buildGradebookScorePayload("10", 100, "bad id", 0), { message: "GRADEBOOK_ENROLLMENT_INVALID" });
  for (const revision of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => buildGradebookScorePayload("10", 100, "enrollment-1", revision), { message: "GRADEBOOK_REVISION_INVALID" });
  }
});

test("gradebook workspace uses the validated score payload and optimistic revision", async () => {
  const workspace = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('import { buildGradebookScorePayload } from "./gradebook-score-input.mjs"'));
  assert.match(workspace, /buildGradebookScorePayload\(raw, scoreMaxScore, entry\.enrollmentId, entry\.revision\)/);
  assert.match(workspace, /body: JSON\.stringify\(payload\)/);
});
