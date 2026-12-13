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
