const test = require("node:test");
const assert = require("node:assert/strict");
const {
  definePlatformIntegrationRegistration,
  evaluatePlatformIntegrationTransition
} = require("../dist/platform-admin/platform-integration-administration-policy");

const now = new Date("2026-12-21T12:00:00.000Z");
const base = {
  providerId: "campus-idp",
  adapterId: "campus.identity",
  adapterVersion: "1.2.0",
  category: "identity",
  displayName: "Campus identity provider",
  endpoint: "https://identity.example.edu/v1",
  authMode: "oauth2-client-credentials",
  secretReference: "secret://integrations/campus-idp/client",
  capabilities: ["identity:lookup", "identity:provision"],
  scope: { kind: "tenant", tenantId: "north-campus" },
  status: "draft",
  revision: 1,
  actorId: "operator-1",
  changedAt: "2026-12-21T11:00:00.000Z",
  reason: "Register approved campus identity integration"
};

test("creates immutable tenant-scoped provider metadata without secret material", () => {
  const registration = definePlatformIntegrationRegistration(base, now);
  assert.equal(registration.schemaVersion, 1);
  assert.equal(registration.scope.tenantId, "north-campus");
  assert.equal(registration.status, "draft");
  assert.equal(Object.isFrozen(registration), true);
  assert.equal(Object.isFrozen(registration.scope), true);
  assert.equal(Object.isFrozen(registration.capabilities), true);
  assert.equal(JSON.stringify(registration).includes("client-secret-value"), false);
});

test("rejects unsafe endpoints, embedded credentials and non-HTTPS URLs", () => {
  for (const endpoint of [
    "http://identity.example.edu",
    "https://user:password@identity.example.edu",
    "https://identity.example.edu?tenant=north-campus",
    "https://identity.example.edu#fragment",
    "https://localhost",
    "https://vault.local"
  ]) {
    assert.throws(() => definePlatformIntegrationRegistration({ ...base, endpoint }, now), TypeError);
  }
});

test("rejects inline secrets, traversal references, and credential-like extra fields", () => {
  assert.throws(() => definePlatformIntegrationRegistration({
    ...base, secretReference: "plain-secret-value"
  }, now), TypeError);
  assert.throws(() => definePlatformIntegrationRegistration({
    ...base, secretReference: "secret://../escape"
  }, now), TypeError);
  assert.throws(() => definePlatformIntegrationRegistration({
    ...base, clientSecret: "never-accept-this"
  }, now), TypeError);
});

test("requires explicit platform or tenant scope and unique bounded capabilities", () => {
  assert.throws(() => definePlatformIntegrationRegistration({
    ...base, scope: { kind: "tenant", tenantId: null }
  }, now), TypeError);
  assert.throws(() => definePlatformIntegrationRegistration({
    ...base, scope: { kind: "platform", tenantId: "north-campus" }
  }, now), TypeError);
  assert.throws(() => definePlatformIntegrationRegistration({
    ...base, capabilities: ["identity:lookup", "identity:lookup"]
  }, now), TypeError);
  assert.throws(() => definePlatformIntegrationRegistration({
    ...base, capabilities: ["*"]
  }, now), TypeError);
});

test("requires independent approval before a provider becomes active", () => {
  const active = {
    ...base, status: "active", approverId: "operator-2",
    approvedAt: "2026-12-21T11:30:00.000Z"
  };
  assert.equal(definePlatformIntegrationRegistration(active, now).status, "active");
  assert.throws(() => definePlatformIntegrationRegistration({
    ...active, approverId: "operator-1"
  }, now), TypeError);
  assert.throws(() => definePlatformIntegrationRegistration({
    ...active, approvedAt: undefined
  }, now), TypeError);
});

test("validates bounded revision metadata and chronology", () => {
  assert.throws(() => definePlatformIntegrationRegistration({
    ...base, revision: 0
  }, now), TypeError);
  assert.throws(() => definePlatformIntegrationRegistration({
    ...base, changedAt: "2026-12-21T13:00:00.000Z"
  }, now), TypeError);
  assert.throws(() => definePlatformIntegrationRegistration({
    ...base, reason: "short"
  }, now), TypeError);
});

test("allows only governed provider lifecycle transitions", () => {
  const approved = evaluatePlatformIntegrationTransition({
    currentStatus: "draft", requestedStatus: "active", actorId: "operator-1",
    approverId: "operator-2", approvedAt: "2026-12-21T11:30:00.000Z",
    changedAt: "2026-12-21T11:00:00.000Z",
    reason: "Approve campus identity provider"
  }, now);
  assert.equal(approved.allowed, true);
  assert.equal(approved.to, "active");
  assert.equal(evaluatePlatformIntegrationTransition({
    currentStatus: "draft", requestedStatus: "active", actorId: "operator-1",
    changedAt: "2026-12-21T11:00:00.000Z",
    reason: "Activate without independent approval"
  }, now).reason, "INDEPENDENT_APPROVAL_REQUIRED");
  assert.equal(evaluatePlatformIntegrationTransition({
    currentStatus: "retired", requestedStatus: "active", actorId: "operator-1",
    approverId: "operator-2", approvedAt: "2026-12-21T11:30:00.000Z",
    changedAt: "2026-12-21T11:00:00.000Z",
    reason: "Attempt to reactivate retired provider"
  }, now).reason, "TRANSITION_NOT_ALLOWED");
});

test("requires reasoned suspension and prevents invalid state transitions", () => {
  assert.equal(evaluatePlatformIntegrationTransition({
    currentStatus: "active", requestedStatus: "suspended", actorId: "operator-1",
    changedAt: "2026-12-21T11:00:00.000Z",
    reason: "Suspend provider after security review"
  }, now).allowed, true);
  assert.equal(evaluatePlatformIntegrationTransition({
    currentStatus: "draft", requestedStatus: "draft", actorId: "operator-1",
    changedAt: "2026-12-21T11:00:00.000Z",
    reason: "Repeat draft state transition"
  }, now).reason, "TRANSITION_NOT_ALLOWED");
});
