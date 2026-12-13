import test from "node:test";
import assert from "node:assert/strict";
import { isPlatformAdminGrantInventory, nextGrantOffset } from "./mac-grant-inventory-contract.mjs";
const row = { actorId: "platform-admin-2", permission: "platform.grant.manage", status: "ACTIVE", validFrom: "2026-12-01T00:00:00.000Z", validUntil: "2027-01-01T00:00:00.000Z", grantedBy: "platform-admin-1", grantReference: "grant-ref-0001" };
test("accepts a bounded grant inventory page with valid records", () => assert.equal(isPlatformAdminGrantInventory({ items: [row], limit: 25, offset: 0 }, 25, 0), true));
test("rejects malformed, unbounded, or cross-page inventory responses", () => {
  assert.equal(isPlatformAdminGrantInventory({ items: [row], limit: 1000, offset: 0 }, 25, 0), false);
  assert.equal(isPlatformAdminGrantInventory({ items: [row], limit: 25, offset: 25 }, 25, 0), false);
  assert.equal(isPlatformAdminGrantInventory({ items: [{ ...row, permission: { $ne: "" } }], limit: 25, offset: 0 }, 25, 0), false);
  assert.equal(isPlatformAdminGrantInventory({ items: [{ ...row, validUntil: "invalid" }], limit: 25, offset: 0 }, 25, 0), false);
  assert.equal(isPlatformAdminGrantInventory({ items: Array(26).fill(row), limit: 25, offset: 0 }, 25, 0), false);
});
test("paginates only complete bounded pages", () => {
  assert.equal(nextGrantOffset(0, 25, 25), 25);
  assert.equal(nextGrantOffset(25, 25, 4), null);
  assert.equal(nextGrantOffset(-1, 25, 25), null);
});