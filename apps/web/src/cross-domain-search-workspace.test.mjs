import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./CrossDomainSearchWorkspace.tsx", import.meta.url), "utf8");

test("cross-domain search is mounted on the authenticated Search & Discovery route", () => {
  assert.match(app, /import CrossDomainSearchWorkspace from "\.\/CrossDomainSearchWorkspace"/);
  assert.match(app, /view==="search"\?[\s\S]*?CrossDomainSearchWorkspace/);
  assert.match(app, /onNavigate=\{next=>go\(next as View\)\}/);
});

test("cross-domain search workspace calls live API and validates bounded response data", () => {
  assert.match(workspace, /"\/search\?query="/);
  assert.match(workspace, /isSearchResponse/);
  assert.match(workspace, /No sample or cached results are shown/);
  assert.match(workspace, /published notices/);
  assert.match(workspace, /onNavigate\(item\.workspace\)/);
  assert.match(workspace, /state === "loading"/);
  assert.match(workspace, /state === "unauthorized"/);
});
