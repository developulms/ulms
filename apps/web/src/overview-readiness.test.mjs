import test from "node:test";
import assert from "node:assert/strict";
import { getOverviewReadiness } from "./overview-readiness.mjs";

test("overview readiness reflects OIDC configuration and signed-out state", () => {
  assert.deepEqual(getOverviewReadiness({
    authenticated: false,
    activeTenant: null,
    oidcConfigured: false,
  }), [
    { label: "Identity provider", value: "Not configured" },
    { label: "Tenant context", value: "Sign-in required" },
    { label: "Academic APIs", value: "Load and validate on workspace access" },
  ]);
});

test("overview readiness never implies a tenant is selected before session verification", () => {
  const result = getOverviewReadiness({
    authenticated: true,
    activeTenant: null,
    oidcConfigured: true,
  });
  assert.equal(result[0].value, "Configuration present");
  assert.equal(result[1].value, "Select an institution");
});

test("overview readiness reflects a verified active tenant without claiming API health", () => {
  const result = getOverviewReadiness({
    authenticated: true,
    activeTenant: "tenant-123",
    oidcConfigured: true,
  });
  assert.equal(result[1].value, "Verified tenant selected");
  assert.equal(result[2].value, "Load and validate on workspace access");
});
