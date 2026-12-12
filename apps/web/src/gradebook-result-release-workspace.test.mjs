import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Gradebook loads and validates release audit history alongside immutable snapshots", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('import { isCourseResultReleaseList, type CourseResultRelease } from "./gradebook-releases-contract.mjs"'));
  assert.ok(source.includes('"/results/releases"'));
  assert.ok(source.includes("void loadCourseResultReleases(normalized)"));
  assert.ok(source.includes("Official release history"));
  assert.ok(source.includes('release.status === "released"'));
});

test("Gradebook exposes reasoned release and revocation actions with offering-bound API paths", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('"/results/snapshots/" + encodeURIComponent(releaseAction.snapshotId) + "/release"'));
  assert.ok(source.includes('"/results/releases/" + encodeURIComponent(releaseAction.releaseEventId) + "/revoke"'));
  assert.ok(source.includes('method: releaseAction.kind === "release" ? "POST" : "PATCH"'));
  assert.ok(source.includes("minLength={10} maxLength={500}"));
  assert.ok(source.includes("JSON.stringify({ reason: releaseReason.trim() })"));
  assert.ok(source.includes("Release to students"));
  assert.ok(source.includes("Confirm revocation"));
});

test("Student Workspace calls only the authenticated released-results history endpoint", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('"/academic/gradebook/me/released-result-history"'));
  assert.ok(source.includes("isReleasedHistory(result)"));
  assert.ok(!source.includes("studentResourceId="));
});
