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
