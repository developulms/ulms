import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("student released-results workspace invalidates outstanding reads on unmount", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /import \{ useEffect, useMemo, useRef, useState \} from "react"/);
  assert.match(source, /useEffect\(\(\) => \(\) => \{/);
  assert.match(source, /loadSequence\.current \+= 1;/);
  assert.match(source, /requestInFlight\.current = false;/);
  assert.match(source, /if \(sequence !== loadSequence\.current\) return;/);
  assert.match(source, /if \(sequence === loadSequence\.current\) \{/);
});


test("student CSV export defers object URL revocation until after the browser consumes the download", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /window\.setTimeout\(\(\) => URL\.revokeObjectURL\(url\), 0\)/);
  assert.doesNotMatch(source, /anchor\.remove\(\);\s*URL\.revokeObjectURL\(url\);/);
});
