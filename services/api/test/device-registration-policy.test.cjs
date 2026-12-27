const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateDeviceRegistration, evaluateDeviceTransition } = require("../dist/offline/device-registration-policy");

const request = {
  tenantId: "tenant-a", subjectId: "student-1", deviceId: "device-1",
  platform: "android", label: " Student phone ",
  publicKeyThumbprint: "A".repeat(43), requestedAt: 1000
};

test("valid enrollment creates a normalized pending record without private key material", () => {
  const result = evaluateDeviceRegistration(request);
  assert.equal(result.allowed, true);
  assert.equal(result.code, "DEVICE_ENROLLMENT_PENDING_APPROVAL");
  assert.equal(result.device.status, "pending");
  assert.equal(result.device.label, "Student phone");
  assert.equal(result.device.version, 1);
  assert.equal("privateKey" in result.device, false);
});

test("rejects malformed tenant, subject, device, platform, label and key thumbprint", () => {
  assert.equal(evaluateDeviceRegistration({ ...request, tenantId: "../other" }).code, "DEVICE_IDENTITY_INVALID");
  assert.equal(evaluateDeviceRegistration({ ...request, platform: "unknown" }).code, "DEVICE_PLATFORM_UNSUPPORTED");
  assert.equal(evaluateDeviceRegistration({ ...request, label: " " }).code, "DEVICE_LABEL_INVALID");
  assert.equal(evaluateDeviceRegistration({ ...request, publicKeyThumbprint: "secret" }).code, "DEVICE_PUBLIC_KEY_THUMBPRINT_INVALID");
  assert.equal(evaluateDeviceRegistration({ ...request, requestedAt: NaN }).code, "DEVICE_REQUEST_TIME_INVALID");
});

test("requires independent approval and increments the optimistic version", () => {
  const pending = evaluateDeviceRegistration(request).device;
  assert.equal(evaluateDeviceTransition(pending, {
    action: "approve", actorId: "student-1", reason: "I approve this device", at: 1100, expectedVersion: 1
  }).code, "DEVICE_INDEPENDENT_APPROVAL_REQUIRED");
  const approved = evaluateDeviceTransition(pending, {
    action: "approve", actorId: "registrar-1", reason: "Verified device ownership", at: 1100, expectedVersion: 1
  });
  assert.equal(approved.allowed, true);
  assert.equal(approved.device.status, "active");
  assert.equal(approved.device.version, 2);
});

test("enforces legal suspend, reactivate and terminal revoke transitions", () => {
  const active = { ...evaluateDeviceRegistration(request).device, status: "active", version: 2 };
  const suspended = evaluateDeviceTransition(active, {
    action: "suspend", actorId: "security-1", reason: "Device reported lost", at: 1200, expectedVersion: 2
  });
  assert.equal(suspended.device.status, "suspended");
  const reactivated = evaluateDeviceTransition(suspended.device, {
    action: "reactivate", actorId: "registrar-1", reason: "Ownership reverified", at: 1300, expectedVersion: 3
  });
  assert.equal(reactivated.device.status, "active");
  const revoked = evaluateDeviceTransition(reactivated.device, {
    action: "revoke", actorId: "security-1", reason: "Device permanently retired", at: 1400, expectedVersion: 4
  });
  assert.equal(revoked.device.status, "revoked");
  assert.equal(evaluateDeviceTransition(revoked.device, {
    action: "reactivate", actorId: "registrar-1", reason: "Attempt reactivation", at: 1500, expectedVersion: 5
  }).code, "DEVICE_NOT_SUSPENDED");
});

test("rejects stale versions and incomplete audit reasons", () => {
  const pending = evaluateDeviceRegistration(request).device;
  assert.equal(evaluateDeviceTransition(pending, {
    action: "approve", actorId: "registrar-1", reason: "Verified ownership", at: 1100, expectedVersion: 0
  }).code, "DEVICE_VERSION_CONFLICT");
  assert.equal(evaluateDeviceTransition(pending, {
    action: "approve", actorId: "registrar-1", reason: "short", at: 1100, expectedVersion: 1
  }).code, "DEVICE_TRANSITION_METADATA_INVALID");
});


test("rejects Proxy-backed and revoked enrollment records before invoking traps", () => {
  let traps = 0;
  const hostile = new Proxy(request, {
    getPrototypeOf() { traps++; throw new Error("prototype trap"); },
    ownKeys() { traps++; throw new Error("keys trap"); },
    getOwnPropertyDescriptor() { traps++; throw new Error("descriptor trap"); }
  });
  assert.equal(evaluateDeviceRegistration(hostile).code, "DEVICE_IDENTITY_INVALID");
  const revoked = Proxy.revocable({ ...request }, {});
  revoked.revoke();
  assert.equal(evaluateDeviceRegistration(revoked.proxy).code, "DEVICE_IDENTITY_INVALID");
  assert.equal(traps, 0);
});

test("rejects accessors, symbols, hidden and unknown enrollment fields without invoking getters", () => {
  let getters = 0;
  const accessor = { ...request };
  Object.defineProperty(accessor, "tenantId", { enumerable: true, get() { getters++; return "tenant-a"; } });
  assert.equal(evaluateDeviceRegistration(accessor).code, "DEVICE_IDENTITY_INVALID");
  const symbol = { ...request };
  symbol[Symbol("extra")] = true;
  assert.equal(evaluateDeviceRegistration(symbol).code, "DEVICE_IDENTITY_INVALID");
  const hidden = { ...request };
  Object.defineProperty(hidden, "extra", { value: true, enumerable: false });
  assert.equal(evaluateDeviceRegistration(hidden).code, "DEVICE_IDENTITY_INVALID");
  assert.equal(evaluateDeviceRegistration({ ...request, unexpected: true }).code, "DEVICE_IDENTITY_INVALID");
  assert.equal(getters, 0);
});

test("returns detached immutable enrollment records", () => {
  const mutable = { ...request };
  const result = evaluateDeviceRegistration(mutable);
  mutable.tenantId = "tenant-other";
  mutable.label = "changed";
  assert.equal(result.device.tenantId, "tenant-a");
  assert.equal(result.device.label, "Student phone");
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.device), true);
});

test("rejects Proxy-backed and revoked transition records before invoking traps", () => {
  const pending = evaluateDeviceRegistration(request).device;
  let traps = 0;
  const command = {
    action: "approve", actorId: "registrar-1", reason: "Verified device ownership",
    at: 1100, expectedVersion: 1
  };
  const hostileCommand = new Proxy(command, {
    ownKeys() { traps++; throw new Error("command keys trap"); },
    get() { traps++; throw new Error("command get trap"); }
  });
  assert.equal(evaluateDeviceTransition(pending, hostileCommand).code, "DEVICE_TRANSITION_IDENTITY_INVALID");
  const revokedCommand = Proxy.revocable({ ...command }, {});
  revokedCommand.revoke();
  assert.equal(evaluateDeviceTransition(pending, revokedCommand.proxy).code, "DEVICE_TRANSITION_IDENTITY_INVALID");
  const hostileDevice = new Proxy(pending, {
    getPrototypeOf() { traps++; throw new Error("device prototype trap"); },
    ownKeys() { traps++; throw new Error("device keys trap"); }
  });
  assert.equal(evaluateDeviceTransition(hostileDevice, command).code, "DEVICE_TRANSITION_IDENTITY_INVALID");
  assert.equal(traps, 0);
});

test("rejects transition accessors and malformed persisted device snapshots", () => {
  const pending = evaluateDeviceRegistration(request).device;
  let getters = 0;
  const accessor = {
    action: "approve", actorId: "registrar-1", reason: "Verified device ownership",
    at: 1100, expectedVersion: 1
  };
  Object.defineProperty(accessor, "actorId", { enumerable: true, get() { getters++; return "registrar-1"; } });
  assert.equal(evaluateDeviceTransition(pending, accessor).code, "DEVICE_TRANSITION_IDENTITY_INVALID");
  assert.equal(evaluateDeviceTransition({ ...pending, tenantId: "bad tenant" }, {
    action: "approve", actorId: "registrar-1", reason: "Verified device ownership",
    at: 1100, expectedVersion: 1
  }).code, "DEVICE_TRANSITION_IDENTITY_INVALID");
  assert.equal(evaluateDeviceTransition({ ...pending, extra: true }, {
    action: "approve", actorId: "registrar-1", reason: "Verified device ownership",
    at: 1100, expectedVersion: 1
  }).code, "DEVICE_TRANSITION_IDENTITY_INVALID");
  assert.equal(getters, 0);
});
