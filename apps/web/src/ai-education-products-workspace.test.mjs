import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("./AIEducationProductsWorkspace.tsx", import.meta.url), "utf8");
const styles = await readFile(new URL("./AIEducationProductsWorkspace.css", import.meta.url), "utf8");

const expectedProducts = [
  ["lecturer", "Autonomous ULMS Lecturer"],
  ["curriculum", "AI Curriculum & Discovery"],
  ["assessment", "AI Exams & Assessment"],
  ["admissions", "AI Admissions"],
  ["matching", "AI Programme Matching"],
  ["essay", "AI Essay Coach"],
  ["career", "AI Career Intelligence"],
  ["support", "AI Student Support"],
  ["research", "AI Research Intelligence"],
  ["institutional", "AI Institutional Intelligence"]
];

const productDeclarations = [...workspace.matchAll(/id:\s*"([a-z]+)",\s*name:\s*"([^"]+)"/g)]
  .map(([, id, name]) => [id, name]);

test("the approved ten ULMS AI products are present exactly once and in the approved order", () => {
  assert.deepEqual(productDeclarations, expectedProducts);
});

test("each AI product has a product-specific prompt, tool allowlist and measurable workspace outcomes", () => {
  for (let index = 0; index < expectedProducts.length; index += 1) {
    const [id] = expectedProducts[index];
    const start = workspace.indexOf(`id: "${id}"`);
    assert.notEqual(start, -1, `Missing product declaration: ${id}`);
    const next = index + 1 < expectedProducts.length
      ? workspace.indexOf(`id: "${expectedProducts[index + 1][0]}"`, start + 1)
      : workspace.indexOf("\n];", start);
    const declaration = workspace.slice(start, next === -1 ? workspace.length : next);
    assert.match(declaration, /toolIds:\s*\[/, `${id} must declare a server tool scope`);
    assert.match(declaration, /outcomes:\s*\[/, `${id} must declare product outcomes`);
    assert.match(declaration, /prompt:\s*"/, `${id} must declare specialist instructions`);
    assert.ok(declaration.includes("tenant-scoped"), `${id} prompt must require tenant-scoped institutional context`);
  }
});

test("the AI workspace fails closed when live server-authorized product grants cannot be verified", () => {
  assert.match(workspace, /setServerCapabilities\(null\)/);
  assert.match(workspace, /Live tool grants could not be verified/);
  assert.match(workspace, /server still rechecks every tool call/);
  assert.match(workspace, /Tools not listed here are not available to this product/);
});

test("provider configuration is not misrepresented as provider reachability or production readiness", () => {
  assert.match(workspace, /does not verify provider reachability, worker health, product connectors or production readiness/);
  assert.match(workspace, /AI execution is unavailable/);
  assert.match(workspace, /Status unavailable/);
});

test("AI product UX preserves human decision authority and labels generated output as advisory", () => {
  assert.match(workspace, /Outputs are assistance, not institutional decisions or published records/);
  assert.match(workspace, /human-governed boundaries/);
  assert.match(workspace, /external scholarly indexes, live labour-market feeds/);
});

test("AI product discovery and cards retain keyboard-visible focus and responsive layouts", () => {
  assert.match(workspace, /type="search"/);
  assert.match(workspace, /aria-label="ULMS AI education products"/);
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /@media\(max-width:600px\)/);
});
