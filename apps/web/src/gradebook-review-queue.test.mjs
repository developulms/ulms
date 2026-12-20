import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  const controller = await readFile(new URL("../../../services/api/src/academic/gradebook.controller.ts", import.meta.url), "utf8");
test("moderation workspace uses the dedicated permissioned review queue", () => {
  assert.ok(source.includes("/review-queue"));
  assert.ok(controller.includes('@RequireAccess({ permissions: ["academic.gradebook.assessment.review.read"] })'));
  assert.ok(source.includes("Refresh review queue"));
  assert.ok(source.includes("reviewQueueLoadedOffering !== loadedOffering"));
  assert.ok(source.includes("reviewQueueItems.filter(item => item.status === \"submitted\")"));
});
test("review queue failures do not display stale assessment entries", () => {
  assert.ok(source.includes("setReviewQueueItems([])"));
  assert.ok(source.includes("setReviewQueueLoadedOffering(\"\")"));
  assert.ok(source.includes("The review queue is hidden."));
});


test("review queue responses are discarded when tenant, session or offering context changes", () => {
  assert.ok(source.includes("const reviewQueueLoadSequence = useRef(0)"));
  assert.ok(source.includes("const targetOffering = loadedOffering"));
  assert.ok(source.includes("sequence !== reviewQueueLoadSequence.current || targetOffering !== loadedOffering"));
  assert.ok(source.includes("if (sequence === reviewQueueLoadSequence.current && targetOffering === loadedOffering) setReviewQueueLoading(false)"));
  assert.ok(source.includes("reviewQueueLoadSequence.current += 1"));
  assert.ok(source.includes("setReviewQueueItems([])"));
  assert.ok(source.includes('setReviewQueueLoadedOffering("")'));
  const selectionStart = source.indexOf("function selectOffering(");
  const selectionEnd = source.indexOf("function handleTabKeyDown(", selectionStart);
  const selection = source.slice(selectionStart, selectionEnd);
  assert.ok(selection.includes("reviewQueueLoadSequence.current += 1"));
  assert.ok(selection.includes("setReviewQueueItems([])"));
});
