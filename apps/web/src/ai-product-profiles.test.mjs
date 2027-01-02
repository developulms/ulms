import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("./AIEducationProductsWorkspace.tsx", import.meta.url), "utf8");

test("all ten ULMS AI product screens bind to stable server-registered product ids", () => {
  const expected = ["lecturer", "curriculum", "assessment", "admissions", "matching", "essay", "career", "support", "research", "institutional"];
  for (const id of expected) assert.ok(workspace.includes(`id: "${id}"`), `missing product ${id}`);
  assert.ok(workspace.includes('id: "lecturer", name: "Autonomous ULMS Lecturer"'), "the first AI product must use the approved Autonomous ULMS Lecturer name");
  assert.match(workspace, /id: selected\.id, title: selected\.name/);
});

test("AI suite accurately describes specialist server profiles and remaining acceptance", () => {
  assert.match(workspace, /Specialist instructions and product-specific read-only tool grants are enforced by the server/);
  assert.match(workspace, /dedicated product evaluations and production acceptance remain outstanding/);
});
