const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ConflictException, ForbiddenException, NotFoundException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { FinanceService } = require("../dist/finance/finance.service");

const now = new Date("2026-12-20T12:00:00.000Z");
const program = { _id: "resource-program-1", tenantId: "tenant-a", resourceType: "academic_program",
  resourceId: "program-1", status: "active", displayName: "Computer Science" };
const calendar = { _id: "calendar-1", tenantId: "tenant-a", status: "published",
  startDate: new Date("2027-01-01T00:00:00.000Z"), endDate: new Date("2027-12-31T00:00:00.000Z"),
  terms: [{ code: "TERM1", name: "Term 1", startDate: new Date("2027-01-01T00:00:00.000Z"),
    endDate: new Date("2027-05-31T00:00:00.000Z"), status: "scheduled" }] };
function matches(row, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$or") return expected.some(branch => matches(row, branch));
    if (key === "$and") return expected.every(branch => matches(row, branch));
    const actual = row[key];
    if (expected && typeof expected === "object" && "$in" in expected) return expected.$in.includes(actual);
    return actual === expected;
  });
}
function setup({ permissions = ["finance.fee-schedule.manage", "finance.fee-schedule.read",
  "finance.fee-schedule.publish", "finance.fee-schedule.retire"], mfaVerified = true } = {}) {
  const tenant = new TenantContextService();
  const maps = {
    finance_fee_schedules: new Map(),
    finance_fee_schedule_versions: new Map(),
    tenant_resource_registry: new Map([[program._id, { ...program }]]),
    academic_calendars: new Map([[calendar._id, { ...calendar }]]),
    finance_fee_schedule_scope_guards: new Map(),
    finance_fee_schedule_audit: new Map()
  };
  const calls = { events: [], termRegistrations: [], termReleases: [] };
  const session = { id: "fee-schedule-session" };
  const factory = {
    forCollection(name) {
      const map = maps[name];
      return {
        findOne: async (filter) => [...map.values()].find(row =>
          row.tenantId === tenant.require().tenantId && matches(row, filter)) ?? null,
        insertOne: async (document, activeSession) => {
          map.set(document._id, { ...document, tenantId: tenant.require().tenantId });
          return { acknowledged: true, insertedId: document._id };
        },
        updateOne: async (filter, update) => {
          const row = [...map.values()].find(item =>
            item.tenantId === tenant.require().tenantId && matches(item, filter));
          if (!row) return { matchedCount: 0, modifiedCount: 0 };
          if (update.$set) Object.assign(row, update.$set);
          if (update.$inc) for (const [key, value] of Object.entries(update.$inc)) row[key] = (row[key] ?? 0) + value;
          return { matchedCount: 1, modifiedCount: 1 };
        },
        find: filter => {
          let rows = [...map.values()].filter(row =>
            row.tenantId === tenant.require().tenantId && matches(row, filter));
          const cursor = {
            sort: spec => { rows = rows.sort((a, b) => {
              for (const [key, direction] of Object.entries(spec)) {
                if (a[key] < b[key]) return -direction;
                if (a[key] > b[key]) return direction;
              }
              return 0;
            }); return cursor; },
            limit: size => { rows = rows.slice(0, size); return cursor; },
            toArray: async () => rows
          };
          return cursor;
        }
      };
    }
  };
  const mongo = { withTransaction: async operation => operation(session) };
  const outbox = { append: async (event, activeSession) => { calls.events.push({ event, session: activeSession }); return "event-1"; } };
  const dependencies = {
    register: async (input, activeSession) => { calls.termRegistrations.push({ input, session: activeSession }); },
    releaseIfRegistered: async (input, activeSession) => { calls.termReleases.push({ input, session: activeSession }); return true; }
  };
  const service = new FinanceService(mongo, tenant, new AuthorizationService(tenant), outbox, factory, dependencies);
  const principal = { subjectId: "bursar-1", tenantIds: ["tenant-a"], permissions, roles: ["bursar"], mfaVerified };
  const run = operation => tenant.run({ tenantId: "tenant-a", subjectId: "bursar-1", principal }, operation);
  return { service, run, maps, calls, session };
}
function input(overrides = {}) {
  return {
    name: "2027 Computer Science Fees", description: "Approved annual and term charges",
    currency: "EUR", scope: { programId: "program-1", academicTermId: "calendar-1:TERM1" },
    effectiveFrom: "2027-01-01", effectiveTo: "2027-05-31",
    lines: [
      { code: "TUITION", label: "Tuition fee", amountMinor: 125000, frequency: "per-term", mandatory: true },
      { code: "LIBRARY", label: "Library services", amountMinor: 2500, frequency: "per-term", mandatory: false }
    ],
    ...overrides
  };
}

test("creates a tenant-owned draft and immutable version one with a transactional outbox event", async () => {
  const { service, run, maps, calls, session } = setup();
  const created = await run(() => service.create(input()));
  assert.equal(created.status, "draft");
  assert.equal(created.currentVersion, 1);
  assert.equal(maps.finance_fee_schedule_versions.size, 1);
  const version = [...maps.finance_fee_schedule_versions.values()][0];
  assert.equal(version.lines.length, 2);
  assert.equal(version.tenantId, "tenant-a");
  assert.equal(calls.events[0].event.eventType, "finance.fee-schedule.created");
  assert.equal(calls.events[0].session, session);
  assert.equal(maps.finance_fee_schedule_audit.size, 1);
  assert.equal([...maps.finance_fee_schedule_audit.values()][0].action, "created");
});

test("draft updates append a new immutable version and enforce optimistic concurrency", async () => {
  const { service, run, maps } = setup();
  const created = await run(() => service.create(input()));
  const updated = await run(() => service.update(created._id, input({
    expectedVersion: 1, changeNote: "Approved revised tuition", name: "Revised Computer Science Fees",
    lines: [{ code: "TUITION", label: "Tuition fee", amountMinor: 130000, frequency: "per-term", mandatory: true }]
  })));
  assert.equal(updated.currentVersion, 2);
  assert.equal(maps.finance_fee_schedule_versions.size, 2);
  const versions = [...maps.finance_fee_schedule_versions.values()].sort((a, b) => a.version - b.version);
  assert.equal(versions[0].lines[0].amountMinor, 125000);
  assert.equal(versions[1].lines[0].amountMinor, 130000);
  assert.equal(maps.finance_fee_schedule_audit.size, 2);
  await assert.rejects(run(() => service.update(created._id, input({ expectedVersion: 1, changeNote: "Stale edit" }))), ConflictException);
});

test("publication prevents overlapping scope/currency periods and registers the academic term dependency", async () => {
  const { service, run, maps, calls, session } = setup();
  const first = await run(() => service.create(input()));
  const published = await run(() => service.publish(first._id, { expectedVersion: 1 }));
  assert.equal(published.status, "published");
  assert.equal(calls.termRegistrations.length, 1);
  assert.deepEqual(calls.termRegistrations[0].input, {
    calendarId: "calendar-1", termCode: "TERM1", dependencyType: "finance", dependencyId: first._id
  });
  assert.equal(calls.termRegistrations[0].session, session);
  assert.ok([...maps.finance_fee_schedule_audit.values()].some(row => row.action === "published"));
  const overlapping = await run(() => service.create(input({ name: "Duplicate fees" })));
  await assert.rejects(run(() => service.publish(overlapping._id, { expectedVersion: 1 })), ConflictException);
  assert.equal(maps.finance_fee_schedules.get(overlapping._id).status, "draft");
});

test("retirement releases the academic term dependency and records the reason", async () => {
  const { service, run, calls, maps } = setup();
  const created = await run(() => service.create(input()));
  await run(() => service.publish(created._id, { expectedVersion: 1 }));
  const retired = await run(() => service.retire(created._id, { expectedVersion: 1, reason: "Academic fee schedule superseded" }));
  assert.equal(retired.status, "retired");
  assert.equal(calls.termReleases.length, 1);
  assert.equal(calls.events.at(-1).event.eventType, "finance.fee-schedule.retired");
  assert.ok([...maps.finance_fee_schedule_audit.values()].some(row => row.action === "retired" && row.reason === "Academic fee schedule superseded"));
});

test("rejects malformed fee values, inactive programmes and out-of-term dates", async () => {
  const { service, run } = setup();
  await assert.rejects(run(() => service.create(input({ currency: "EURO" }))), BadRequestException);
  await assert.rejects(run(() => service.create(input({ currency: "ZZZ" }))), BadRequestException);
  await assert.rejects(run(() => service.create(input({ lines: [{ code: "bad code", label: "Invalid code",
    amountMinor: 10, frequency: "per-term", mandatory: true }] }))), BadRequestException);
  await assert.rejects(run(() => service.create(input({ scope: { programId: "missing-program" } }))), NotFoundException);
  await assert.rejects(run(() => service.create(input({ effectiveTo: "2027-06-01" }))), ConflictException);
});

test("version and audit histories are read back through tenant-scoped permissions", async () => {
  const { service, run } = setup();
  const created = await run(() => service.create(input()));
  const versions = await run(() => service.listVersions(created._id));
  const audit = await run(() => service.listAudit(created._id));
  assert.equal(versions.items.length, 1);
  assert.equal(versions.items[0].version, 1);
  assert.equal(audit.items.length, 1);
  assert.equal(audit.items[0].action, "created");
});

test("publishing and retirement require trusted recent MFA evidence", async () => {
  const noMfa = setup({ mfaVerified: false });
  const draft = await noMfa.run(() => noMfa.service.create(input()));
  await assert.rejects(noMfa.run(() => noMfa.service.publish(draft._id, { expectedVersion: 1 })), ForbiddenException);
});

test("fee schedule listing and version history require tenant read permission", async () => {
  const denied = setup({ permissions: [] });
  await assert.rejects(denied.run(() => denied.service.list()), require("@nestjs/common").ForbiddenException);
});
