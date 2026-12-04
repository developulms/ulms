const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const academicSource = path.resolve(__dirname, "../src/academic");

function listTypeScriptFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) return listTypeScriptFiles(absolutePath);
    return entry.isFile() && entry.name.endsWith(".ts") ? [absolutePath] : [];
  });
}

test("academic domain accesses MongoDB only through the tenant-scoped repository boundary", () => {
  const directCollectionAccess = [];
  const directCollectionPattern = /\b(?:this\.)?(?:mongo|database|db)\.db\.collection\s*(?:<[^>]+>)?\s*\(|\b(?:database|db)\.collection\s*(?:<[^>]+>)?\s*\(/;

  for (const file of listTypeScriptFiles(academicSource)) {
    const source = fs.readFileSync(file, "utf8");
    const lines = source.split(/\r?\n/);
    lines.forEach((line, index) => {
      if (directCollectionPattern.test(line)) {
        directCollectionAccess.push(`${path.relative(academicSource, file)}:${index + 1}`);
      }
    });
  }

  assert.deepEqual(
    directCollectionAccess,
    [],
    [
      "Academic domain code must use TenantMongoCollectionFactory and TenantMongoCollection.",
      "Direct MongoDB collection access bypasses the mandatory tenant predicate.",
      ...directCollectionAccess
    ].join("\n")
  );
});
