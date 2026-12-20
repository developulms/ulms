import test from "node:test";
import assert from "node:assert/strict";
import { validateAnnouncementCommand, validateAnnouncementRecord } from "./announcement-contract.mjs";

const context = { tenantId: "tenant-a", actorId: "operator-1" };
const command = { title: "Term registration opens", body: "Registration begins Monday.", audience: [{ kind: "ROLE", tenantId: "tenant-a", targetId: "STUDENT" }], idempotencyKey: "notice-create-001" };
const stamp = "2026-12-20T10:00:00.000Z";

test("normalizes a tenant-scoped draft and freezes its audience", () => {
  const result = validateAnnouncementCommand(command, context);
  assert.equal(result.state, "DRAFT");
  assert.equal(result.publishAt, null);
  assert.equal(Object.isFrozen(result.audience), true);
});

test("rejects cross-tenant and duplicate audience scopes", () => {
  assert.throws(() => validateAnnouncementCommand({ ...command, audience: [{ kind: "USER", tenantId: "tenant-b", targetId: "u1" }] }, context), /cross tenant/);
  assert.throws(() => validateAnnouncementCommand({ ...command, audience: [command.audience[0], command.audience[0]] }, context), /Duplicate/);
});

test("requires an explicit audience and valid bounded content", () => {
  assert.throws(() => validateAnnouncementCommand({ ...command, audience: [] }, context), /at least one/);
  assert.throws(() => validateAnnouncementCommand({ ...command, title: " " }, context), /title/);
  assert.throws(() => validateAnnouncementCommand({ ...command, body: "x".repeat(20001) }, context), /body/);
});

test("scheduled commands require a timestamp and draft commands cannot carry one", () => {
  assert.throws(() => validateAnnouncementCommand({ ...command, state: "SCHEDULED" }, context), /require publishAt/);
  const scheduled = validateAnnouncementCommand({ ...command, state: "SCHEDULED", publishAt: "2026-12-21T08:00:00+01:00" }, context);
  assert.equal(scheduled.publishAt, "2026-12-21T07:00:00.000Z");
  assert.throws(() => validateAnnouncementCommand({ ...command, publishAt: stamp }, context), /only valid/);
});

test("prevents clients from creating published or withdrawn terminal states", () => {
  assert.throws(() => validateAnnouncementCommand({ ...command, state: "PUBLISHED" }, context), /terminal lifecycle/);
  assert.throws(() => validateAnnouncementCommand({ ...command, state: "WITHDRAWN" }, context), /terminal lifecycle/);
});

test("public announcements are tenant-wide only", () => {
  assert.throws(() => validateAnnouncementCommand({ ...command, visibility: "PUBLIC" }, context), /tenant-wide/);
  assert.doesNotThrow(() => validateAnnouncementCommand({ ...command, visibility: "PUBLIC", audience: [{ kind: "TENANT", tenantId: "tenant-a" }] }, context));
});

test("requires an idempotency key and valid optimistic version", () => {
  assert.throws(() => validateAnnouncementCommand({ ...command, idempotencyKey: "" }, context), /idempotencyKey/);
  assert.throws(() => validateAnnouncementCommand({ ...command, expectedVersion: -1 }, context), /expectedVersion/);
});

test("validates server record tenant identity, lifecycle evidence and timestamps", () => {
  const record = { id: "notice-1", tenantId: "tenant-a", version: 1, state: "PUBLISHED", createdAt: stamp, updatedAt: stamp, createdBy: "operator-1", title: command.title, body: command.body, audience: command.audience, publishedAt: stamp };
  assert.equal(validateAnnouncementRecord(record, { tenantId: "tenant-a" }).state, "PUBLISHED");
  assert.throws(() => validateAnnouncementRecord(record, { tenantId: "tenant-b" }), /different tenant/);
  assert.throws(() => validateAnnouncementRecord({ ...record, publishedAt: null }), /requires publishedAt/);
  assert.throws(() => validateAnnouncementRecord({ ...record, updatedAt: "2026-12-19T10:00:00.000Z" }), /out of order/);
});
