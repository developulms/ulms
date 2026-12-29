import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("moderation workspace exposes approve and return actions only for submitted assessments", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('reviewQueueItems.filter(item => item.status === "submitted").map(item => ('));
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

test("moderation history is loaded and validated before display and ignores stale offering responses", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("isModerationHistoryList(result, targetOffering, assessment._id)"));
  assert.ok(source.includes("const moderationHistoryLoadSequence = useRef(0)"));
  assert.ok(source.includes("sequence !== moderationHistoryLoadSequence.current || targetOffering !== loadedOffering"));
  assert.ok(source.includes('"/moderation-history"'));
  assert.ok(source.includes('aria-label="Immutable moderation decision history"'));
  assert.ok(source.includes('entry.decision === "returned" ?'));
  assert.ok(source.includes("Reopened for correction"));
});


test("offering changes clear cached moderation history, selection and pending moderation UI", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  const selection = source.slice(source.indexOf("function selectOffering("), source.indexOf("function handleTabKeyDown("));
  assert.ok(selection.includes("setModerationNotes({})"));
  assert.ok(selection.includes('setModerationMessage("")'));
  assert.ok(selection.includes('setModerationSavingId("")'));
  assert.ok(selection.includes("setModerationHistory({})"));
  assert.ok(selection.includes('setModerationHistoryExpandedId("")'));
  assert.ok(selection.includes('setModerationHistoryLoadingId("")'));
});


test("repeated Gradebook actions expose contextual accessible names while retaining their existing handlers", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  const expected = [
    'aria-label={"Open assessment " + item.name + " (" + item._id + ")"}',
    'aria-label={"Submit assessment " + item.name + " (" + item._id + ") for moderation"}',
    'aria-label={"Link student account for " + displayName + " (" + (studentResourceId ?? "missing student record") + ")"}',
    'aria-label={"Revoke student account link for " + displayName + " (" + accountLink.subjectId + ")"}',
    'aria-label={"Save draft score for enrollment " + entry.enrollmentId}',
    'aria-label={"Approve assessment " + item.name + " (" + item._id + ")"}',
    'aria-label={"Return assessment " + item.name + " (" + item._id + ") for correction"}',
    'aria-label={"Reopen returned assessment " + item.name + " (" + item._id + ")"}',
    'aria-label={"Publish approved assessment " + item.name + " (" + item._id + ")"}',
    'aria-label={"Revoke results release for snapshot " + snapshot.snapshotId}',
    'aria-label={"Supersede current results with snapshot " + snapshot.snapshotId}',
    'aria-label={"Release results to students from snapshot " + snapshot.snapshotId}'
  ];
  for (const accessibleName of expected) assert.ok(source.includes(accessibleName), "Missing " + accessibleName);
  for (const handler of [
    'openAssessment(item)', 'submitAssessment(item)', 'beginStudentIdentityLinkAction(accountLink, displayName)',
    'saveDraftScore(entry)', 'decideModeration(item, "approve")', 'decideModeration(item, "return")',
    'reopenReturnedAssessment(item)', 'publishApprovedAssessment(item)',
    'beginReleaseAction(snapshot, "REVOKE")', 'beginReleaseAction(snapshot, "SUPERSEDE")',
    'beginReleaseAction(snapshot, "RELEASE")'
  ]) assert.ok(source.includes(handler), "Existing action handler missing: " + handler);
});
