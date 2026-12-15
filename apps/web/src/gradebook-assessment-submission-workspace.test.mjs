import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Gradebook exposes submission only for open assessments and locks submitted assessment actions", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('item.status === "open" ? <button type="button" className="text-button" disabled={saving} aria-label={"Submit assessment " + item.name + " (" + item._id + ") for moderation"} onClick={() => void submitAssessment(item)}>Submit for moderation</button>'));
  assert.ok(source.includes('item.status === "submitted" ? <span className="muted">Awaiting independent moderation</span>'));
});

test("submission uses the tenant-authenticated API, explicit confirmation and validates the response", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('"/assessments/" + encodeURIComponent(assessment._id) + "/submit"'));
  assert.ok(source.includes('if (!window.confirm("Submit " + assessment.name + " for independent moderation? The saved scores will be locked.")) return;'));
  assert.ok(source.includes('(result as { status?: unknown }).status !== "submitted"'));
  assert.ok(source.includes("loadAssessments(targetOffering)"));
  assert.ok(source.includes("every active enrollment has a saved score"));
});


test("assessment submission cannot publish stale feedback into a newly selected course offering", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("const assessmentSubmissionSequence = useRef(0)"));
  assert.ok(source.includes("assessmentSubmissionSequence.current += 1;"));
  assert.ok(source.includes("assessmentActionSequence.current += 1;"));
  assert.ok(source.includes("moderationHistoryLoadSequence.current += 1;"));
  const submit = source.split("async function submitAssessment")[1]?.split("async function reopenReturnedAssessment")[0] ?? "";
  assert.ok(submit.includes("const mutation = ++assessmentSubmissionSequence.current"));
  assert.ok(submit.includes("const targetOffering = loadedOffering"));
  assert.ok(submit.includes("if (mutation !== assessmentSubmissionSequence.current) return;"));
  assert.ok(submit.includes("loadAssessments(targetOffering)"));
  assert.ok(submit.includes("if (mutation === assessmentSubmissionSequence.current) setSaving(false)"));
});
