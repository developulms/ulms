const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const sourceRoot = path.join(__dirname, "../src");
const allowedDirectAccess = new Set([
  "events/outbox.repository.ts",
  "events/outbox-writer.ts",
  "tenancy/tenant-mongo-collection.factory.ts",
  "tenancy/tenant-mongo-collection.ts"
]);

function collectTypeScriptFiles(directory, relative = "") {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    const nextRelative = path.join(relative, entry.name);
    if (entry.isDirectory()) return collectTypeScriptFiles(absolute, nextRelative);
    return entry.isFile() && entry.name.endsWith(".ts") ? [nextRelative] : [];
  });
}

test("domain source accesses MongoDB collections only through the tenant repository boundary", () => {
  const violations = [];
  const directCollectionAccess = /\b(?:database|(?:this\.)?mongo\.db)\.collection(?:<[^>\n]+>)?\s*\(/g;

  for (const relativePath of collectTypeScriptFiles(sourceRoot)) {
    const normalizedPath = relativePath.split(path.sep).join("/");
    const isMigrationInfrastructure = normalizedPath.startsWith("database/migrations/");
    if (isMigrationInfrastructure || allowedDirectAccess.has(normalizedPath)) continue;

    const source = fs.readFileSync(path.join(sourceRoot, relativePath), "utf8");
    for (const match of source.matchAll(directCollectionAccess)) {
      const line = source.slice(0, match.index).split("\n").length;
      violations.push(`${normalizedPath}:${line}`);
    }
  }

  assert.deepEqual(
    violations,
    [],
    [
      "Direct MongoDB collection access detected outside approved infrastructure boundaries:",
      ...violations,
      "Tenant-owned domain data must use TenantMongoCollectionFactory."
    ].join("\n")
  );
});
