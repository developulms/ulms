const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const sourceRoot = path.join(__dirname, "../src");
const rawCollectionAccess = /\.collection(?:<|\s*\()/;
const explicitlyPrivilegedPaths = [
  "tenancy/tenant-mongo-collection.factory.ts",
  "authentication/mongo-identity-directory.ts",
  "authentication/mongo-token-revocation.service.ts",
  "events/outbox.repository.ts",
  "agent/agent-execution.service.ts",
  "agent/agent-worker-identity.service.ts",
  "agent/agent-worker-approval-gate.service.ts",
  "agent/agent-worker-tool-executor.service.ts",
  "system-workers/system-worker-audit.service.ts",
  "system-workers/mongo-system-worker-credential-verifier.ts",
  "platform-admin/platform-demo-dataset.repository.ts",
  "platform-admin/platform-demo-data-approval.repository.ts",
  "platform-admin/platform-admin-grant-inventory.repository.ts",
  "platform-admin/platform-audit-read.repository.ts",
  "platform-admin/platform-hosting-provider.repository.ts",
  "platform-admin/platform-authorization-policy.repository.ts",
  "platform-admin/tenant-registry-lifecycle.repository.ts",
  "platform-admin/mad-overview.repository.ts"
];

function collectTypeScriptFiles(directory, relative = "") {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const childRelative = path.join(relative, entry.name);
    const childAbsolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectTypeScriptFiles(childAbsolute, childRelative);
    return entry.isFile() && entry.name.endsWith(".ts") ? [childRelative] : [];
  });
}

function isAllowedInfrastructurePath(relativePath) {
  return explicitlyPrivilegedPaths.includes(relativePath) ||
    relativePath.startsWith(path.join("database", "migrations") + path.sep);
}

test("raw MongoDB collection access is restricted to explicit infrastructure boundaries", () => {
  const violations = collectTypeScriptFiles(sourceRoot).filter((relativePath) => {
    if (isAllowedInfrastructurePath(relativePath)) return false;
    const source = fs.readFileSync(path.join(sourceRoot, relativePath), "utf8");
    return rawCollectionAccess.test(source);
  });

  assert.deepEqual(
    violations,
    [],
    [
      "Tenant-owned and domain code must use TenantMongoCollectionFactory.",
      "Raw collection access is reserved for the tenant collection factory, schema migrations,",
      "the platform identity directory and token-revocation writer, the global outbox repository, the dedicated agent-worker execution, read-only tool/identity and one-time approval-consumption boundaries, the signed system-worker credential verifier, the append-only platform audit writer, the platform demo dataset and approval repositories, the platform hosting-provider registry repository, the versioned platform authorization-policy/approval repository, and the read-only platform MAD aggregate repository.",
      "Platform grant inventory reads, platform audit reads and writes, demo-data approval operations, and MAD aggregate reads are isolated behind dedicated repository boundaries."
    ].join(" ")
  );
});
