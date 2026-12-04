const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("outbox dispatcher is not exported as an application-wide provider", () => {
  const modulePath = path.join(__dirname, "../src/events/outbox.module.ts");
  const source = fs.readFileSync(modulePath, "utf8");
  const exportsMatch = source.match(/exports:\s*\[([^\]]*)\]/);
  assert.ok(exportsMatch, "OutboxModule must declare an explicit export list");
  assert.match(exportsMatch[1], /OutboxWriter/);
  assert.doesNotMatch(exportsMatch[1], /OutboxDispatcher/);
});
