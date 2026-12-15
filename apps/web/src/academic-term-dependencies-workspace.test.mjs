import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("term dependency register distinguishes verified empty state from unavailable API responses", async () => {
  const source = await readFile(new URL("./AcademicTermDependenciesWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const \[availability, setAvailability\] = useState<"loading" \| "ready" \| "unauthorized" \| "unavailable">\("loading"\)/);
  assert.match(source, /setAvailability\("ready"\)/);
  assert.match(source, /setAvailability\(cause instanceof Error && cause\.message === "AUTH" \? "unauthorized" : "unavailable"\)/);
  assert.match(source, /availability !== "ready" \? <div className="empty">/);
  assert.match(source, /no empty register is assumed/i);
  assert.match(source, /rows\.length === 0 \? <div className="empty"><h3>No dependencies registered/);
});

test("term dependency mutations require a verified register and report refresh failures truthfully", async () => {
  const source = await readFile(new URL("./AcademicTermDependenciesWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /disabled=\{busy \|\| availability !== "ready" \|\| !dependencyId\.trim\(\)\}/);
  assert.match(source, /const refreshed = await load\(\)/);
  assert.match(source, /Dependency registration was accepted, but the register could not be refreshed/);
  assert.match(source, /Dependency release was accepted, but the register could not be refreshed/);
});


test("term dependency register and release validate authoritative mutation responses", async () => {
  const source = await readFile(new URL("./AcademicTermDependenciesWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const created: unknown = await request<unknown>/);
  assert.match(source, /isTermDependencyMutationResult\(created, calendarId, termCode/);
  assert.match(source, /const released: unknown = await request<unknown>/);
  assert.match(source, /isTermDependencyReleaseResult\(released, item\._id\)/);
  assert.match(source, /failed parent, identity and active-state validation/);
  assert.match(source, /failed identifier and released-state validation/);
});

test("term dependency loading is announced to assistive technology", async () => {
  const source = await readFile(new URL("./AcademicTermDependenciesWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /Loading tenant-scoped dependencies…<\/p>/);
  assert.match(source, /className="loading" role="status" aria-live="polite" aria-atomic="true">Loading tenant-scoped dependencies/);
});


test("term dependency table has a descriptive caption and explicit column headers", async () => {
  const source = await readFile(new URL("./AcademicTermDependenciesWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /<caption className="sr-only">Registered dependencies for \{termName\} \(\{termCode\}\) in calendar \{calendarId\}<\/caption>/);
  assert.equal((source.match(/<th scope="col">/g) || []).length, 5);
});


test("repeated term dependency release actions identify their domain record accessibly", async () => {
  const source = await readFile(new URL("./AcademicTermDependenciesWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /aria-label=\{\"Release \" \+ item\.dependencyType \+ \" dependency \" \+ item\.dependencyId\}/);
  assert.match(source, /onClick=\{\(\) => void release\(item\)\}/);
});
