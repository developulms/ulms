const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ConflictException, ForbiddenException, NotFoundException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { LibraryDigitalService } = require("../dist/library/library-digital.service");

const now = new Date("2026-12-20T12:00:00.000Z");
const baseCatalog = {
  _id: "digital-record-001", tenantId: "university-a", accessionNumber: "DIG-001",
  title: "Institutional eBook", creators: ["Author"], materialType: "digital",
  subjects: [], status: "active", createdBy: "librarian-1", updatedBy: "librarian-1",
  createdAt: now, updatedAt: now
};
function matches(row, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$and") return expected.every(branch => matches(row, branch));
    if (key === "$or") return expected.some(branch => matches(row, branch));
    const actual = row[key];
    if (expected && typeof expected === "object" && "$in" in expected) {
      const values = Array.isArray(actual) ? actual : [actual];
      return values.some(value => expected.$in.includes(value));
    }
    if (expected && typeof expected === "object" && "$gt" in expected) return actual > expected.$gt;
    return actual === expected;
  });
}
function setup({ permissions = ["library.digital-resource.manage", "library.digital-resource.read", "library.digital-resource.access"], roles = ["student"], catalogRows = [baseCatalog], resourceRows = [] } = {}) {
  const tenant = new TenantContextService();
  const catalog = new Map(catalogRows.map(row => [row._id, { ...row }]));
  const resources = new Map(resourceRows.map(row => [row._id, { ...row }]));
  const calls = { inserts: [], updates: [], events: [], reads: [] };
  const session = { id: "digital-library-session" };
  const collection = (name, map) => ({
    findOne: async filter => [...map.values()].find(row =>
      row.tenantId === tenant.require().tenantId && matches(row, filter)) ?? null,
    insertOne: async (document, activeSession) => {
      map.set(document._id, document);
      calls.inserts.push({ name, document, session: activeSession });
      return { acknowledged: true };
    },
    updateOne: async (filter, update, activeSession) => {
      const row = [...map.values()].find(candidate =>
        candidate.tenantId === tenant.require().tenantId && matches(candidate, filter));
      if (!row) return { matchedCount: 0, modifiedCount: 0 };
      map.set(row._id, { ...row, ...update.$set });
      calls.updates.push({ name, filter, update, session: activeSession });
      return { matchedCount: 1, modifiedCount: 1 };
    },
    find: filter => {
      let rows = [...map.values()].filter(row =>
        row.tenantId === tenant.require().tenantId && matches(row, filter));
      calls.reads.push({ name, filter });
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
  });
  const factory = { forCollection: name => name === "library_catalog"
    ? collection(name, catalog) : collection(name, resources) };
  const mongo = { withTransaction: operation => operation(session) };
  const outbox = { append: async (event, activeSession) => {
    calls.events.push({ event, session: activeSession }); return "event-001";
  }};
  const service = new LibraryDigitalService(mongo, tenant, new AuthorizationService(tenant), outbox, factory);
  const principal = { subjectId: "librarian-1", tenantIds: ["university-a"], permissions, roles };
  const run = operation => tenant.run({ tenantId: "university-a", subjectId: "librarian-1", principal }, operation);
  return { service, run, catalog, resources, calls, session };
}
function createInput(overrides = {}) {
  return {
    catalogRecordId: "digital-record-001", title: "Research database", description: "Licensed institutional access",
    resourceUrl: "https://provider.example/resource/123", accessLevel: "roles", allowedRoles: ["student"],
    licenceName: "University licence", licenceExpiresAt: "2027-12-31T23:59:59.000Z", ...overrides
  };
}

test("creates a tenant-owned digital resource transactionally and appends its outbox event", async () => {
  const { service, run, resources, calls, session } = setup();
  const result = await run(() => service.create(createInput()));
  assert.equal(result.tenantId, "university-a");
  assert.equal(result.catalogRecordId, "digital-record-001");
  assert.equal(resources.size, 1);
  assert.equal(calls.inserts[0].session, session);
  assert.equal(calls.events[0].session, session);
  assert.equal(calls.events[0].event.eventType, "library.digital-resource.created");
  assert.equal(calls.events[0].event.payload.accessLevel, "roles");
});

test("rejects resources that are not linked to an active digital catalog record", async () => {
  const { service, run } = setup({ catalogRows: [{ ...baseCatalog, materialType: "book" }] });
  await assert.rejects(run(() => service.create(createInput())), NotFoundException);
  const withdrawn = setup({ catalogRows: [{ ...baseCatalog, status: "withdrawn" }] });
  await assert.rejects(withdrawn.run(() => withdrawn.service.create(createInput())), NotFoundException);
});

test("rejects unsafe URLs, role-policy mismatches, expired licences and accessor-backed input", async () => {
  const { service, run } = setup();
  await assert.rejects(run(() => service.create(createInput({ resourceUrl: "http://provider.example/file" }))), BadRequestException);
  await assert.rejects(run(() => service.create(createInput({ resourceUrl: "https://user:pass@provider.example/file" }))), BadRequestException);
  await assert.rejects(run(() => service.create(createInput({ resourceUrl: "https://localhost/resource" }))), BadRequestException);
  await assert.rejects(run(() => service.create(createInput({ accessLevel: "roles", allowedRoles: [] }))), BadRequestException);
  await assert.rejects(run(() => service.create(createInput({ accessLevel: "institutional", allowedRoles: ["student"] }))), BadRequestException);
  await assert.rejects(run(() => service.create(createInput({ licenceExpiresAt: "2020-01-01T00:00:00.000Z" }))), BadRequestException);
  const accessor = createInput();
  Object.defineProperty(accessor, "title", { enumerable: true, get() { throw new Error("getter executed"); } });
  await assert.rejects(run(() => service.create(accessor)), BadRequestException);
});

test("available resources enforce role, licence expiry and active parent catalog status", async () => {
  const active = { ...baseCatalog };
  const withdrawn = { ...baseCatalog, _id: "digital-record-002", accessionNumber: "DIG-002", status: "withdrawn" };
  const resource = (id, catalogRecordId, accessLevel, allowedRoles, expiry) => ({
    _id: id, tenantId: "university-a", catalogRecordId, title: id, description: "Description",
    resourceUrl: "https://provider.example/" + id, accessLevel, allowedRoles, licenceName: "Licence",
    licenceExpiresAt: expiry, status: "active", createdBy: "librarian-1", updatedBy: "librarian-1",
    createdAt: now, updatedAt: now
  });
  const setupResult = setup({
    catalogRows: [active, withdrawn],
    resourceRows: [
      resource("open-1", active._id, "open", [], null),
      resource("role-1", active._id, "roles", ["student"], new Date("2027-01-02T00:00:00.000Z")),
      resource("role-2", active._id, "roles", ["lecturer"], null),
      resource("expired-1", active._id, "institutional", [], new Date("2026-01-01T00:00:00.000Z")),
      resource("withdrawn-parent", withdrawn._id, "open", [], null)
    ]
  });
  const result = await setupResult.run(() => setupResult.service.listAvailable("20"));
  assert.deepEqual(result.items.map(item => item._id), ["open-1", "role-1"]);
  assert.equal(result.limit, 20);
  assert.ok(result.items.every(item => !("tenantId" in item) && !("createdBy" in item)));
});

test("digital resource reads require explicit tenant permission", async () => {
  const denied = setup({ permissions: [] });
  await assert.rejects(denied.run(() => denied.service.listAvailable()), ForbiddenException);
  await assert.rejects(denied.run(() => denied.service.list()), ForbiddenException);
});


test("digital resource creation rejects Proxy-backed and revoked Proxy inputs without invoking traps", async () => {
  const { service, run } = setup();
  let traps = 0;
  const hostile = new Proxy(createInput(), {
    getPrototypeOf() { traps++; throw new Error("prototype trap"); },
    ownKeys() { traps++; throw new Error("keys trap"); },
    getOwnPropertyDescriptor() { traps++; throw new Error("descriptor trap"); }
  });
  await assert.rejects(run(() => service.create(hostile)), BadRequestException);
  const revoked = Proxy.revocable(createInput(), {});
  revoked.revoke();
  await assert.rejects(run(() => service.create(revoked.proxy)), BadRequestException);
  const hostileRoles = new Proxy(["student"], {
    getPrototypeOf() { traps++; throw new Error("role prototype trap"); },
    ownKeys() { traps++; throw new Error("role keys trap"); }
  });
  await assert.rejects(run(() => service.create(createInput({ allowedRoles: hostileRoles }))), BadRequestException);
  const revokedRoles = Proxy.revocable(["student"], {});
  revokedRoles.revoke();
  await assert.rejects(run(() => service.create(createInput({ allowedRoles: revokedRoles.proxy }))), BadRequestException);
  assert.equal(traps, 0);
});

test("digital resource lifecycle suspends transactionally and appends a status event", async () => {
  const resource = {
    _id: "resource-001", tenantId: "university-a", catalogRecordId: baseCatalog._id,
    title: "Research database", description: "Description", resourceUrl: "https://provider.example/resource",
    accessLevel: "institutional", allowedRoles: [], licenceName: "University licence",
    licenceExpiresAt: new Date("2027-12-31T23:59:59.000Z"), status: "active",
    createdBy: "librarian-1", updatedBy: "librarian-1", createdAt: now, updatedAt: now
  };
  const { service, run, resources, calls, session } = setup({ resourceRows: [resource] });
  const result = await run(() => service.updateStatus(resource._id, {
    status: "suspended", expectedUpdatedAt: now.toISOString()
  }));
  assert.equal(result.status, "suspended");
  assert.equal(resources.get(resource._id).status, "suspended");
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].session, session);
  assert.equal(calls.events[0].event.eventType, "library.digital-resource.suspended");
  assert.equal(calls.events[0].event.payload.previousStatus, "active");
});

test("digital resource reactivation requires active digital parent and unexpired licence", async () => {
  const resource = {
    _id: "resource-002", tenantId: "university-a", catalogRecordId: baseCatalog._id,
    title: "Research database", description: "Description", resourceUrl: "https://provider.example/resource",
    accessLevel: "institutional", allowedRoles: [], licenceName: "University licence",
    licenceExpiresAt: new Date("2027-12-31T23:59:59.000Z"), status: "suspended",
    createdBy: "librarian-1", updatedBy: "librarian-1", createdAt: now, updatedAt: now
  };
  const { service, run, resources, calls } = setup({ resourceRows: [resource] });
  const result = await run(() => service.updateStatus(resource._id, {
    status: "active", expectedUpdatedAt: now.toISOString()
  }));
  assert.equal(result.status, "active");
  assert.equal(resources.get(resource._id).status, "active");
  assert.equal(calls.events[0].event.eventType, "library.digital-resource.reactivated");

  const expired = setup({ resourceRows: [{ ...resource, _id: "resource-expired", licenceExpiresAt: new Date("2026-01-01T00:00:00.000Z") }] });
  await assert.rejects(expired.run(() => expired.service.updateStatus("resource-expired", {
    status: "active", expectedUpdatedAt: now.toISOString()
  })), ConflictException);
  const withdrawn = setup({
    catalogRows: [{ ...baseCatalog, status: "withdrawn" }],
    resourceRows: [{ ...resource, _id: "resource-withdrawn" }]
  });
  await assert.rejects(withdrawn.run(() => withdrawn.service.updateStatus("resource-withdrawn", {
    status: "active", expectedUpdatedAt: now.toISOString()
  })), ConflictException);
});

test("digital resource lifecycle rejects stale writes and keeps archived resources terminal", async () => {
  const archived = {
    _id: "resource-archived", tenantId: "university-a", catalogRecordId: baseCatalog._id,
    title: "Archived resource", description: "Description", resourceUrl: "https://provider.example/resource",
    accessLevel: "open", allowedRoles: [], licenceName: "Open licence", licenceExpiresAt: null,
    status: "archived", createdBy: "librarian-1", updatedBy: "librarian-1", createdAt: now, updatedAt: now
  };
  const { service, run, calls } = setup({ resourceRows: [archived] });
  await assert.rejects(run(() => service.updateStatus(archived._id, {
    status: "active", expectedUpdatedAt: now.toISOString()
  })), ConflictException);
  await assert.rejects(run(() => service.updateStatus(archived._id, {
    status: "suspended", expectedUpdatedAt: "2026-12-19T12:00:00.000Z"
  })), ConflictException);
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.events.length, 0);
});

test("managed digital resource listing can isolate suspended and archived lifecycle states", async () => {
  const resource = (id, status) => ({
    _id: id, tenantId: "university-a", catalogRecordId: baseCatalog._id, title: id,
    description: "Description", resourceUrl: "https://provider.example/" + id, accessLevel: "open",
    allowedRoles: [], licenceName: "Licence", licenceExpiresAt: null, status,
    createdBy: "librarian-1", updatedBy: "librarian-1", createdAt: now, updatedAt: now
  });
  const { service, run, calls } = setup({ resourceRows: [
    resource("active-1", "active"), resource("suspended-1", "suspended"), resource("archived-1", "archived")
  ] });
  const suspended = await run(() => service.list({ status: "suspended" }));
  assert.deepEqual(suspended.items.map(item => item._id), ["suspended-1"]);
  assert.equal(calls.reads.at(-1).filter.status, "suspended");
  await assert.rejects(run(() => service.list({ status: "deleted" })), BadRequestException);
});

test("inactive digital resource management lists require manage permission", async () => {
  const reader = setup({ permissions: ["library.digital-resource.read"], resourceRows: [] });
  const active = await reader.run(() => reader.service.list({ status: "active" }));
  assert.deepEqual(active.items, []);
  await assert.rejects(reader.run(() => reader.service.list({ status: "suspended" })), ForbiddenException);
  await assert.rejects(reader.run(() => reader.service.list({ status: "archived" })), ForbiddenException);
  assert.equal(reader.calls.reads.length, 1);
});
