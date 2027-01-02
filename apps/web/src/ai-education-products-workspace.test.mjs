import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("./AIEducationProductsWorkspace.tsx", import.meta.url), "utf8");
const styles = await readFile(new URL("./AIEducationProductsWorkspace.css", import.meta.url), "utf8");

test("AI product discovery and workspace navigation expose accessible names and live feedback", () => {
  assert.match(workspace, /aria-label="ULMS AI education products"/);
  assert.match(workspace, /<label htmlFor="ai-product-search">Find an AI product<\/label>/);
  assert.match(workspace, /id="ai-product-search" type="search"/);
  assert.match(workspace, /aria-label="Clear AI product search"/);
  assert.match(workspace, /role="status" aria-live="polite"/);
  assert.match(workspace, /role="alert"/);
  assert.match(workspace, /Open product workspace/);
  assert.match(workspace, /All AI products/);
});

test("AI product cards and tool-scope panel remain keyboard-visible and usable on narrow screens", () => {
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,260px\),1fr\)\)/);
  assert.match(styles, /@media\(max-width:600px\)\{\.ai-products-grid\{grid-template-columns:1fr\}/);
  assert.match(styles, /min-width:0/);
  assert.match(styles, /overflow-wrap:anywhere/);
  assert.match(workspace, /aria-labelledby="ai-product-tool-scope-title"/);
  assert.match(workspace, /disabled=\{capabilitiesLoading\}/);
});
