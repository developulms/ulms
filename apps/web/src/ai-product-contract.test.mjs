import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const ui = await readFile(new URL("./AIEducationProductsWorkspace.tsx", import.meta.url), "utf8");
const api = await readFile(new URL("../../services/api/src/agent/agent-product-profiles.ts", import.meta.url), "utf8");

function stringSet(source) {
  return [...source.matchAll(/"([a-z][a-z0-9]*(?:\\.[a-z][a-z0-9]*)*)"/g)].map((match) => match[1]);
}

function constantLists(source) {
  const lists = new Map();
  for (const match of source.matchAll(/const\\s+(\\w+)\\s*=\\s*\\[([\\s\\S]*?)\\]\\s*as const/g)) {
    lists.set(match[1], stringSet(match[2]));
  }
  return lists;
}

function productBlocks(source) {
  const blocks = new Map();
  const pattern = /\\{\\s*id:\\s*"([^"]+)"[\\s\\S]*?toolIds:\\s*\\[([\\s\\S]*?)\\][\\s\\S]*?\\n\\s*\\},/g;
  for (const match of source.matchAll(pattern)) blocks.set(match[1], stringSet(match[2]));
  return blocks;
}

function apiProfiles(source) {
  const blocks = new Map();
  const pattern = /(?:^|\\n)\\s{2}(\\w+):\\s*\\{\\s*id:\\s*"([^"]+)"[\\s\\S]*?allowedToolIds:\\s*([^\\n]+)\\n\\s{2}\\},/g;
  const constants = constantLists(source);
  for (const match of source.matchAll(pattern)) {
    const tools = [];
    for (const token of match[3].matchAll(/(?:\\.\\.\\.)?(\\w+)/g)) {
      if (constants.has(token[1])) tools.push(...constants.get(token[1]));
    }
    tools.push(...stringSet(match[3]));
    blocks.set(match[2], [...new Set(tools)]);
  }
  return blocks;
}

test("all ten approved AI products have matching frontend and backend identities", () => {
  const uiProducts = productBlocks(ui);
  const backendProducts = apiProfiles(api);
  const expected = [
    "lecturer", "curriculum", "assessment", "admissions", "matching",
    "essay", "career", "support", "research", "institutional"
  ];
  assert.deepEqual([...uiProducts.keys()].sort(), [...expected].sort());
  assert.deepEqual([...backendProducts.keys()].sort(), [...expected].sort());
  for (const id of expected) {
    assert.match(ui, new RegExp('id:\\s*"' + id + '"'));
    assert.match(api, new RegExp('id:\\s*"' + id + '"'));
  }
});

test("frontend product tool disclosures never exceed the server-owned product allowlists", () => {
  const uiProducts = productBlocks(ui);
  const backendProducts = apiProfiles(api);
  for (const [id, tools] of uiProducts) {
    const allowed = new Set(backendProducts.get(id) ?? []);
    assert.ok(allowed.size > 0, `Backend allowlist for ${id} must be discoverable`);
    for (const tool of tools) {
      assert.ok(allowed.has(tool), `Frontend advertises ${tool} for ${id}, but the backend does not allow it`);
    }
  }
});

test("the approved Autonomous ULMS Lecturer identity is retained in both layers", () => {
  assert.match(ui, /name:\\s*"Autonomous ULMS Lecturer"/);
  assert.match(api, /title:\\s*"Autonomous ULMS Lecturer"/);
});
