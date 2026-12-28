const test = require("node:test");
const assert = require("node:assert/strict");
const { selectHostingTopology } = require("../dist/integrations/hosting-topology-selection-policy");

const publishedAt = "2026-12-23T00:00:00Z";
const provider = (providerId, resourceTypes, capabilities = ["provision", "managed-tls"]) => ({
  schemaVersion: 1,
  providerId,
  version: "1.0.0",
  status: "active",
  regions: ["africa-east-1"],
  resourceTypes,
  capabilities,
  credentialRef: "vault://ulms/providers/" + providerId + "/staging",
  publishedAt
});
const components = [
  { componentId: "frontend", resourceType: "static-site", region: "africa-east-1", requiredCapabilities: ["provision"] },
  { componentId: "api", resourceType: "api-service", region: "africa-east-1", requiredCapabilities: ["provision", "managed-tls"] },
  { componentId: "worker", resourceType: "worker", region: "africa-east-1", requiredCapabilities: ["provision"] }
];

test("selects the smallest provider set that covers every workload component", () => {
  const result = selectHostingTopology([
    provider("aws", ["static-site", "api-service", "worker"]),
    provider("vercel", ["static-site"]),
    provider("render", ["api-service", "worker"])
  ], { environment: "staging", components });
  assert.equal(result.selected, true);
  assert.deepEqual(result.providerIds, ["aws"]);
  assert.equal(result.assignments.length, 3);
  assert.equal(result.executionAuthorized, false);
});

test("selects deterministically when equally sized provider sets cover the workload", () => {
  const result = selectHostingTopology([
    provider("vercel", ["static-site", "api-service", "worker"]),
    provider("aws", ["static-site", "api-service", "worker"])
  ], { environment: "staging", components });
  assert.deepEqual(result.providerIds, ["aws"]);
});

test("reports uncovered components instead of inventing a deployment topology", () => {
  const result = selectHostingTopology([
    provider("vercel", ["static-site"]),
    provider("render", ["api-service"])
  ], { environment: "staging", components });
  assert.equal(result.selected, false);
  assert.deepEqual(result.uncoveredComponentIds, ["worker"]);
  assert.equal(result.executionAuthorized, false);
});

test("rejects duplicate provider identities and duplicate component identifiers", () => {
  assert.throws(() => selectHostingTopology([
    provider("aws", ["static-site"]), provider("aws", ["api-service"])
  ], { environment: "staging", components }));
  assert.throws(() => selectHostingTopology([
    provider("aws", ["static-site", "api-service", "worker"])
  ], { environment: "staging", components: [components[0], components[0]] }));
});

test("does not select suspended providers", () => {
  const suspended = { ...provider("aws", ["static-site", "api-service", "worker"]), status: "suspended" };
  const result = selectHostingTopology([suspended], { environment: "staging", components });
  assert.equal(result.selected, false);
});

test("rejects proxy-backed and accessor-backed topology inputs without executing traps or getters", () => {
  let traps = 0;
  let getters = 0;
  const proxyProviders = new Proxy([], {
    getPrototypeOf() { traps += 1; throw new Error("prototype trap"); },
    ownKeys() { traps += 1; throw new Error("keys trap"); }
  });
  assert.throws(() => selectHostingTopology(proxyProviders, { environment: "staging", components }));
  const hostileProvider = new Proxy(provider("aws", ["static-site", "api-service", "worker"]), {
    getPrototypeOf() { traps += 1; throw new Error("provider prototype trap"); },
    ownKeys() { traps += 1; throw new Error("provider keys trap"); }
  });
  assert.throws(() => selectHostingTopology([hostileProvider], { environment: "staging", components }));
  const accessorRequest = Object.defineProperties({}, {
    environment: { enumerable: true, get() { getters += 1; return "staging"; } },
    components: { enumerable: true, value: components }
  });
  assert.throws(() => selectHostingTopology([provider("aws", ["static-site", "api-service", "worker"])], accessorRequest));
  const proxiedCapabilities = new Proxy(["provision"], {
    getPrototypeOf() { traps += 1; throw new Error("array prototype trap"); },
    ownKeys() { traps += 1; throw new Error("array keys trap"); }
  });
  const hostileComponent = { ...components[0], requiredCapabilities: proxiedCapabilities };
  assert.throws(() => selectHostingTopology(
    [provider("aws", ["static-site", "api-service", "worker"])],
    { environment: "staging", components: [hostileComponent] }
  ));
  assert.equal(traps, 0);
  assert.equal(getters, 0);
});
