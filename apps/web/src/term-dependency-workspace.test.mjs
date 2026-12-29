import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("term dependency mutations cannot publish stale results after the panel unmounts", async () => {
  const source = await readFile(new URL("./AcademicTermDependenciesWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const mutationSequence = useRef\(0\)/);
  assert.match(source, /sequence\.current(?:\+\+|\s*\+=\s*1)/);
  assert.match(source, /mutationSequence\.current(?:\+\+|\s*\+=\s*1)/);
  for (const name of ["async function register", "async function release"]) {
    const start = source.indexOf(name);
    const end = source.indexOf(name === "async function register" ? "async function release" : "return <section", start);
    const action = source.slice(start, end);
    assert.match(action, /const mutation = \+\+mutationSequence\.current/);
    assert.match(action, /if \(mutation !== mutationSequence\.current\) return;/);
    assert.match(action, /if \(mutation === mutationSequence\.current\) setBusy\(false\)/);
  }
});


test("workspace input validation and HTML length match the 128-character API limit", async () => {
  const source = await readFile(new URL("./AcademicTermDependenciesWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /id\.length > 128\).*1–128 characters/);
  assert.match(source, /maxLength=\{128\} value=\{dependencyId\}/);
});

test("workspace guidance reflects automatically registered timetable dependencies", async () => {
  const source = await readFile(new URL("./AcademicTermDependenciesWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /Timetables are linked automatically by the timetable transaction/);
  assert.match(source, /attendance and finance dependencies remain unavailable/);
  assert.doesNotMatch(source, /timetable, attendance and finance links remain unavailable/);
});
