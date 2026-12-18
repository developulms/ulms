import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./TenantDemoFixtureConsumer.tsx", import.meta.url), "utf8");

test("tenant fixture consumer uses only the active authenticated tenant selection", () => {
  assert.match(source, /const selectedTenant = activeTenantId\?\.trim\(\) \?\? ""/);
  assert.match(source, /value=\{activeTenantId \?\? ""\} readOnly aria-readonly="true"/);
  assert.doesNotMatch(source, /setTenantId|value=\{tenantId\} onChange/);
});
