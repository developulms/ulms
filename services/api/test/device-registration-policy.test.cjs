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
