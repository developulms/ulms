import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Gradebook unmount invalidates account-link reads and mutations", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  const cleanup = source.match(/return \(\) => \{([^}]+)\};/);
  assert.ok(cleanup, "Gradebook effect must invalidate outstanding work on unmount");
  assert.match(cleanup[1], /accountLinkLoadSequence\.current \+= 1/);
  assert.match(cleanup[1], /accountLinkMutationSequence\.current \+= 1/);
  assert.match(source, /if \(sequence !== accountLinkMutationSequence\.current \|\| targetOffering !== loadedOffering\) return;/);
});

test("Gradebook clears the selected offering and all dependent records when an offering refresh fails", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  const start = source.indexOf("async function loadOfferings()");
  const end = source.indexOf("useEffect(() => {", start);
  const loader = source.slice(start, end);
  assert.match(loader, /catch \(error\) \{/);
  assert.match(loader, /setOfferings\(\[\]\);[\s\S]*if \(offeringId\) selectOffering\(""\)/);
  assert.match(source, /function selectOffering\(nextOfferingId: string\)/);
  assert.match(source, /setLoadedOffering\("".*\)/);
  assert.match(source, /setResultSnapshots\(\[\]\)/);
  assert.match(source, /setReleasedCourseResults\(null\)/);
});

test("Gradebook invalidates assessment and moderation work when the offering changes or workspace unmounts", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const assessmentActionSequence = useRef\(0\)/);
  assert.match(source, /const moderationHistoryLoadSequence = useRef\(0\)/);
  assert.match(source, /assessmentActionSequence\.current \+= 1/);
  assert.match(source, /moderationHistoryLoadSequence\.current \+= 1/);
  assert.match(source, /mutation !== assessmentActionSequence\.current \|\| targetOffering !== loadedOffering/);
  assert.match(source, /sequence !== moderationHistoryLoadSequence\.current \|\| targetOffering !== loadedOffering/);
});


test("all gradebook register tables expose descriptive captions and explicit column header semantics", async () => {
 const workspace = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /Assessment register for the selected course offering, including score limits, weighting, due dates, lifecycle status and available actions/);
 assert.match(workspace, /Course offering enrolment roster with linked student identity, student account and score-entry availability/);
 assert.match(workspace, /Draft score register for enrolled students, including current revision and save action/);
 assert.match(workspace, /Result rows captured in snapshot \{snapshot\.snapshotId\}/);
 assert.equal((workspace.match(/<th scope="col">/g) ?? []).length, 41);
});


test("Gradebook clears selected offering data and reloads choices after an institution switch", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /window\\.addEventListener\\("ulms:tenant-context-changed", handleTenantChange\\)/);
  assert.match(source, /const handleTenantChange = \(\) => \{[\\s\\S]*?invalidatePendingWork\(\);[\\s\\S]*?selectOffering\("\\"\);[\\s\\S]*?setOfferings\(\[\]\);[\\s\\S]*?void loadOfferings\(\);/);
  assert.match(source, /setItems\(\[\]\)/);
  assert.match(source, /setScoreItems\(\[\]\)/);
  assert.match(source, /setResultSnapshots\(\[\]\)/);
  assert.match(source, /setReleasedCourseResults\(null\)/);
  assert.match(source, /accountLinkMutationSequence\\.current \\+= 1/);
  assert.match(source, /window\\.removeEventListener\\("ulms:tenant-context-changed", handleTenantChange\\)/);
});

test("Gradebook invalidates all pending work and clears offerings when the session expires", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /window\\.addEventListener\\("ulms:session-expired", handleSessionExpired\\)/);
  assert.match(source, /const handleSessionExpired = \(\) => \{[\\s\\S]*?invalidatePendingWork\(\);[\\s\\S]*?selectOffering\("\\"\);[\\s\\S]*?setOfferings\(\[\]\);[\\s\\S]*?setOfferingsLoading\(false\);/);
  assert.match(source, /Your session has expired\\. Sign in again to access gradebook records\\./);
  assert.match(source, /window\\.removeEventListener\\("ulms:session-expired", handleSessionExpired\\)/);
  assert.match(source, /pendingReleaseIntentRef\\.current = null/);
});
