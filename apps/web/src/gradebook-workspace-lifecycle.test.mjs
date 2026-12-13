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
  assert.match(loader, /setOfferings\(\[\]\);[\s\S]*if \(offeringId\) selectOffering\(" "\)/);
  assert.match(source, /function selectOffering\(nextOfferingId: string\)/);
  assert.match(source, /setLoadedOffering\("\ "\)/);
  assert.match(source, /setResultSnapshots\(\[\]\)/);
  assert.match(source, /setReleasedCourseResults\(null\)/);
});
