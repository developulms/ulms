import test from "node:test";
import assert from "node:assert/strict";
import { BadRequestException } from "@nestjs/common";
import { snapshotAudienceSegmentInput } from "../src/notifications/audiences.input-policy.mjs";
const valid = () => ({ name: "  Students  ", description: "  Current cohort  ", roles: ["student", "faculty"] });
test("snapshots and normalizes a valid audience definition", () => {
  assert.deepEqual(snapshotAudienceSegmentInput(valid()), { name: "Students", description: "Current cohort", roles: ["faculty", "student"] });
});
test("rejects proxy-backed records without reading attacker-controlled properties", () => {
  const input = new Proxy(valid(), { ownKeys() { throw new Error("trap"); } });
  assert.throws(() => snapshotAudienceSegmentInput(input), BadRequestException);
});
test("rejects accessors, hidden fields, symbols and inherited properties", () => {
  const accessor = valid(); Object.defineProperty(accessor, "name", { enumerable: true, get() { throw new Error("getter"); } });
  assert.throws(() => snapshotAudienceSegmentInput(accessor), BadRequestException);
  const hidden = valid(); Object.defineProperty(hidden, "extra", { value: true, enumerable: false });
  assert.throws(() => snapshotAudienceSegmentInput(hidden), BadRequestException);
  const symbolic = valid(); symbolic[Symbol("extra")] = true;
  assert.throws(() => snapshotAudienceSegmentInput(symbolic), BadRequestException);
  assert.throws(() => snapshotAudienceSegmentInput(Object.assign(Object.create({ inherited: true }), valid())), BadRequestException);
});
test("rejects sparse, accessor-backed, duplicate and unsupported role arrays", () => {
  const sparse = valid(); sparse.roles = new Array(1);
  assert.throws(() => snapshotAudienceSegmentInput(sparse), BadRequestException);
  const accessor = valid(); Object.defineProperty(accessor.roles, "0", { enumerable: true, get() { throw new Error("getter"); } });
  assert.throws(() => snapshotAudienceSegmentInput(accessor), BadRequestException);
  const duplicate = valid(); duplicate.roles = ["student", "student"];
  assert.throws(() => snapshotAudienceSegmentInput(duplicate), BadRequestException);
  const unsupported = valid(); unsupported.roles = ["root"];
  assert.throws(() => snapshotAudienceSegmentInput(unsupported), BadRequestException);
  const tenantWide = valid(); tenantWide.roles = ["student", "instructor", "faculty", "staff", "administrator", "librarian", "finance", "registrar"];
  assert.throws(() => snapshotAudienceSegmentInput(tenantWide), BadRequestException);
});
test("rejects hostile proxy arrays and unsupported array properties", () => {
  const proxyRoles = valid(); proxyRoles.roles = new Proxy(["student"], { getPrototypeOf() { throw new Error("trap"); } });
  assert.throws(() => snapshotAudienceSegmentInput(proxyRoles), BadRequestException);
  const extra = valid(); extra.roles.extra = true;
  assert.throws(() => snapshotAudienceSegmentInput(extra), BadRequestException);
});
