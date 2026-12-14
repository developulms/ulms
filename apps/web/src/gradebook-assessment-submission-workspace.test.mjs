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
  assert.ok(source.includes("loadAssessments(targetOffering)"));
  assert.ok(source.includes("every active enrollment has a saved score"));
});


test("assessment submission cannot publish stale feedback into a newly selected course offering", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const assessmentSubmissionSequence = useRef\\(0\\)/);
  assert.match(source, /assessmentSubmissionSequence\\.current \\+= 1;/);
  assert.match(source, /assessmentActionSequence\\.current \\+= 1;/);
  assert.match(source, /moderationHistoryLoadSequence\\.current \\+= 1;/);
  const submit = source.split("async function submitAssessment")[1]?.split("async function reopenReturnedAssessment")[0] ?? "";
  assert.match(submit, /const mutation = \\+\\+assessmentSubmissionSequence\\.current/);
  assert.match(submit, /const targetOffering = loadedOffering/);
  assert.match(submit, /if \\(mutation !== assessmentSubmissionSequence\\.current\\) return;/);
  assert.match(submit, /loadAssessments\\(targetOffering\\)/);
  assert.match(submit, /if \\(mutation === assessmentSubmissionSequence\\.current\\) setSaving\\(false\\)/);
});
