import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("./AIEducationProductsWorkspace.tsx", import.meta.url), "utf8");

const expectedProducts = [
  ["lecturer", "ULMS AI Lecturer"],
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

test("all ten approved AI education products are present exactly once with distinct product IDs", () => {
  for (const [id, name] of expectedProducts) {
    assert.equal(workspace.split(`id: "${id}"`).length - 1, 1, `expected one product ID for ${name}`);
    assert.equal(workspace.split(`name: "${name}"`).length - 1, 1, `expected one product label for ${name}`);
  }
  assert.match(workspace, /const products: Product\[\] = \[/);
  assert.match(workspace, /products\.map\(\(product, index\)/);
});

test("each AI product has a bounded workflow prompt and defined learning or service outcomes", () => {
  const productBlocks = workspace.split(/\n  \{\n    id: "/).slice(1);
  assert.equal(productBlocks.length, 10);
  for (const block of productBlocks) {
    assert.match(block, /summary: "[^"]{20,}"/);
    assert.match(block, /outcomes: \[[^\]]+\]/);
    assert.match(block, /prompt: "Act as [^"]{40,}"/);
  }
  assert.match(workspace, /Review the starter prompt before sending it/);
  assert.match(workspace, /Outputs are assistance, not institutional decisions or published records/);
});

test("AI product prompts preserve human governance and prohibit fabricated institutional evidence", () => {
  for (const phrase of [
    "leave approval and curriculum publication to authorized academic reviewers",
    "Do not generate confidential live examination content, assign official grades",
    "Do not infer protected characteristics",
    "make an admission decision",
    "preserve my authorship",
    "do not promise employment outcomes",
    "Do not diagnose",
    "Never invent papers, DOIs, results or ethics approvals",
    "Do not fabricate metrics"
  ]) assert.ok(workspace.includes(phrase), `missing governance boundary: ${phrase}`);
});

test("AI suite is explicit that specialist orchestration and validated data connectors remain separate acceptance work", () => {
  assert.match(workspace, /Product-specific model orchestration, validated institutional data connectors and dedicated acceptance tests remain separate integration work/);
  assert.match(workspace, /does not claim that all ten specialist backends are independently deployed/);
});


test("AI education products are reachable from the main application navigation and route", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /import AIEducationProductsWorkspace from "\.\/AIEducationProductsWorkspace"/);
  assert.match(app, /id:"aiEducation",label:"AI education products"/);
  assert.match(app, /view==="aiEducation"[^\n]*<AIEducationProductsWorkspace/);
  assert.match(app, /request=\{request\} stream=\{streamAgentEvents\}/);
});
