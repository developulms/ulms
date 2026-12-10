const test = require("node:test");
const assert = require("node:assert/strict");
const { ConflictException, ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { AcademicOrganizationService } = require("../dist/academic/academic-organization.service");

function setup(parent = null, permissions = ["academic.organization.create", "academic.organization.read", "academic.organization.update", "academic.organization.archive", "academic.organization.restore"], activeChild = null) {
  const context = new TenantContextService();
  const calls = { lookups: [], inserts: [], updates: [], events: [] };
  const session = { id: "academic-org-session" };
  const collection = {
    findOne: async (filter, activeSession) => {
      calls.lookups.push({ filter, session: activeSession });
      return filter.parentId ? activeChild : parent;
    },
    insertOne: async (document, activeSession) => {
      calls.inserts.push({ document, session: activeSession });
      return { acknowledged: true };
    },
    updateOne: async (filter, update, activeSession) => {
      calls.updates.push({ filter, update, session: activeSession });
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    },
    find: () => ({ sort: () => ({ limit: () => ({ toArray: async () => [] }) }) })
  };
  const collections = {
    forCollection: (name) => {
      assert.equal(name, "academic_organizations");
      return collection;
    }
  };
  const mongo = { withTransaction: async (operation) => operation(session) };
  const authorization = new AuthorizationService(context);
  const outbox = {
    append: async (event, activeSession) => {
      calls.events.push({ event, session: activeSession });
      return "outbox-event-1";
    }
  };
  const service = new AcademicOrganizationService(mongo, context, authorization, outbox, collections);
  const principal = {
    subjectId: "registrar-1",
    tenantIds: ["university-a"],
    permissions
  };
  return { context, calls, service, principal, session };
}

function campus() {
  return {
    _id: "campus-1",
    tenantId: "university-a",
    code: "MAIN",
    name: "Main Campus",
    type: "campus",
    parentId: null,
    ancestorIds: [],
    depth: 0,
    status: "active",
    createdBy: "registrar-1",
    updatedBy: "registrar-1",
    createdAt: new Date(),
    updatedAt: new Date()
  };
}


function setupReparent(current, newParent, descendants = [], permissions = ["academic.organization.reparent"]) {
  const context = new TenantContextService();
  const calls = { lookups: [], descendantQueries: [], updates: [], events: [] };
  const session = { id: "academic-org-reparent-session" };
  const records = new Map([[current._id, current], [newParent._id, newParent]]);
  const collection = {
    findOne: async (filter, activeSession) => {
      calls.lookups.push({ filter, session: activeSession });
      const record = records.get(filter._id);
      if (!record || (filter.status && record.status !== filter.status)) return null;
      return record;
    },
    find: (filter, activeSession) => ({
      toArray: async () => {
        calls.descendantQueries.push({ filter, session: activeSession });
        return descendants;
      }
    }),
    updateOne: async (filter, update, activeSession) => {
      calls.updates.push({ filter, update, session: activeSession });
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    }
  };
  const collections = { forCollection: (name) => {
    assert.equal(name, "academic_organizations");
    return collection;
  }};
  const mongo = { withTransaction: async (operation) => operation(session) };
  const authorization = new AuthorizationService(context);
  const outbox = { append: async (event, activeSession) => {
    calls.events.push({ event, session: activeSession });
    return "outbox-reparent-event";
  }};
  const service = new AcademicOrganizationService(mongo, context, authorization, outbox, collections);
  const principal = {
    subjectId: "registrar-1",
    tenantIds: ["university-a"],
    permissions
  };
  return { context, calls, service, principal, session };
}

test("creates a root campus and writes its event in the same tenant transaction", async () => {
  const { context, calls, service, principal, session } = setup();
  const created = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.create({ code: "MAIN", name: "Main Campus", type: "campus" }));

  assert.equal(created.tenantId, "university-a");
  assert.equal(created.parentId, null);
  assert.deepEqual(created.ancestorIds, []);
  assert.equal(created.depth, 0);
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.inserts[0].session, session);
  assert.equal(calls.events.length, 1);
  assert.equal(calls.events[0].event.eventType, "academic.organization.created");
  assert.equal(calls.events[0].session, session);
});

test("creates a faculty beneath a campus and records the complete ancestry", async () => {
  const existingParent = campus();
  const { context, calls, service, principal, session } = setup(existingParent);
  const created = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.create({
    code: "SCI",
    name: "Faculty of Science",
    type: "faculty",
    parentId: "campus-1"
  }));

  assert.equal(calls.lookups.length, 1);
  assert.deepEqual(calls.lookups[0].filter, { _id: "campus-1", status: "active" });
  assert.equal(calls.lookups[0].session, session);
  assert.equal(calls.updates.length, 1);
  assert.deepEqual(calls.updates[0].filter, {
    _id: "campus-1",
    status: "active",
    updatedAt: existingParent.updatedAt
  });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.updates[0].update.$set.updatedBy, "registrar-1");
  assert.equal(created.parentId, "campus-1");
  assert.deepEqual(created.ancestorIds, ["campus-1"]);
  assert.equal(created.depth, 1);
  assert.equal(calls.events[0].event.payload.parentId, "campus-1");
});

test("rejects a department directly beneath a campus without writing data", async () => {
  const { context, calls, service, principal } = setup(campus());
  await assert.rejects(
    context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal
    }, () => service.create({
      code: "COMP",
      name: "Computer Science",
      type: "department",
      parentId: "campus-1"
    })),
    ConflictException
  );
  assert.equal(calls.inserts.length, 0);
  assert.equal(calls.events.length, 0);
});

test("rejects creation when the trusted principal lacks the required permission", async () => {
  const { context, calls, service, principal } = setup(campus(), ["academic.organization.read"]);
  await assert.rejects(
    context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal
    }, () => service.create({
      code: "SCI",
      name: "Faculty of Science",
      type: "faculty",
      parentId: "campus-1"
    })),
    ForbiddenException
  );
  assert.equal(calls.inserts.length, 0);
  assert.equal(calls.events.length, 0);
});


test("updates an active organization name with optimistic concurrency and transactional outbox", async () => {
  const existing = campus();
  const { context, calls, service, principal, session } = setup(existing);
  const updated = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.update("campus-1", {
    name: "Main and Innovation Campus",
    expectedUpdatedAt: existing.updatedAt.toISOString()
  }));

  assert.equal(updated.name, "Main and Innovation Campus");
  assert.equal(updated.updatedBy, "registrar-1");
  assert.equal(calls.updates.length, 1);
  assert.deepEqual(calls.updates[0].filter, {
    _id: "campus-1",
    status: "active",
    updatedAt: existing.updatedAt
  });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.updates[0].update.$set.name, "Main and Innovation Campus");
  assert.equal(calls.events.length, 1);
  assert.equal(calls.events[0].event.eventType, "academic.organization.updated");
  assert.deepEqual(calls.events[0].event.payload.changedFields, ["name"]);
  assert.equal(calls.events[0].session, session);
});

test("rejects a stale organization update without writing or publishing", async () => {
  const existing = campus();
  const { context, calls, service, principal } = setup(existing);
  await assert.rejects(
    context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal
    }, () => service.update("campus-1", {
      name: "Stale Campus Name",
      expectedUpdatedAt: "2026-01-01T00:00:00.000Z"
    })),
    /changed before this update/
  );
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.events.length, 0);
});

test("rejects organization updates without the dedicated update permission", async () => {
  const existing = campus();
  const { context, calls, service, principal } = setup(existing, ["academic.organization.read"]);
  await assert.rejects(
    context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal
    }, () => service.update("campus-1", {
      name: "Unauthorized Campus Name",
      expectedUpdatedAt: existing.updatedAt.toISOString()
    })),
    ForbiddenException
  );
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.events.length, 0);
});


test("archives an active leaf and writes the archival event in the same transaction", async () => {
  const existing = campus();
  const { context, calls, service, principal, session } = setup(existing);
  const archived = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.archive("campus-1", {
    expectedUpdatedAt: existing.updatedAt.toISOString()
  }));

  assert.equal(archived.status, "archived");
  assert.equal(archived.updatedBy, "registrar-1");
  assert.equal(calls.lookups.length, 2);
  assert.deepEqual(calls.lookups[1].filter, {
    parentId: "campus-1",
    status: "active"
  });
  assert.equal(calls.lookups[1].session, session);
  assert.equal(calls.updates.length, 1);
  assert.deepEqual(calls.updates[0].filter, {
    _id: "campus-1",
    status: "active",
    updatedAt: existing.updatedAt
  });
  assert.equal(calls.updates[0].update.$set.status, "archived");
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events.length, 1);
  assert.equal(calls.events[0].event.eventType, "academic.organization.archived");
  assert.equal(calls.events[0].session, session);
});

test("refuses to archive an organization while it has active children", async () => {
  const existing = campus();
  const activeChild = { _id: "faculty-1", parentId: "campus-1", status: "active" };
  const { context, calls, service, principal } = setup(existing, undefined, activeChild);
  await assert.rejects(
    context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal
    }, () => service.archive("campus-1", {
      expectedUpdatedAt: existing.updatedAt.toISOString()
    })),
    /active child units/
  );
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.events.length, 0);
});

test("rejects stale archival and missing archive permission without writes", async () => {
  const existing = campus();
  const stale = setup(existing);
  await assert.rejects(
    stale.context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal: stale.principal
    }, () => stale.service.archive("campus-1", {
      expectedUpdatedAt: "2026-01-01T00:00:00.000Z"
    })),
    /changed before archival/
  );
  assert.equal(stale.calls.updates.length, 0);

  const unauthorized = setup(existing, ["academic.organization.read"]);
  await assert.rejects(
    unauthorized.context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal: unauthorized.principal
    }, () => unauthorized.service.archive("campus-1", {
      expectedUpdatedAt: existing.updatedAt.toISOString()
    })),
    ForbiddenException
  );
  assert.equal(unauthorized.calls.updates.length, 0);
  assert.equal(unauthorized.calls.events.length, 0);
});


test("restores an archived root organization with optimistic concurrency and transactional outbox", async () => {
  const existing = { ...campus(), status: "archived" };
  const { context, calls, service, principal, session } = setup(existing);
  const restored = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.restore("campus-1", {
    expectedUpdatedAt: existing.updatedAt.toISOString()
  }));

  assert.equal(restored.status, "active");
  assert.equal(restored.updatedBy, "registrar-1");
  assert.equal(calls.updates.length, 1);
  assert.deepEqual(calls.updates[0].filter, {
    _id: "campus-1",
    status: "archived",
    updatedAt: existing.updatedAt
  });
  assert.equal(calls.updates[0].update.$set.status, "active");
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events.length, 1);
  assert.equal(calls.events[0].event.eventType, "academic.organization.restored");
  assert.equal(calls.events[0].session, session);
});

test("rejects stale organization restoration and missing restore permission without writes", async () => {
  const existing = { ...campus(), status: "archived" };
  const stale = setup(existing);
  await assert.rejects(
    stale.context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal: stale.principal
    }, () => stale.service.restore("campus-1", {
      expectedUpdatedAt: "2026-01-01T00:00:00.000Z"
    })),
    /changed before restoration/
  );
  assert.equal(stale.calls.updates.length, 0);
  assert.equal(stale.calls.events.length, 0);

  const unauthorized = setup(existing, ["academic.organization.read"]);
  await assert.rejects(
    unauthorized.context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal: unauthorized.principal
    }, () => unauthorized.service.restore("campus-1", {
      expectedUpdatedAt: existing.updatedAt.toISOString()
    })),
    ForbiddenException
  );
  assert.equal(unauthorized.calls.updates.length, 0);
  assert.equal(unauthorized.calls.events.length, 0);
});


test("reparents an active subtree and updates archived and active descendants atomically", async () => {
  const current = {
    ...campus(),
    _id: "faculty-1",
    code: "SCI",
    name: "Faculty of Science",
    type: "faculty",
    parentId: null
  };
  const newParent = { ...campus(), _id: "campus-2", code: "WEST", name: "West Campus" };
  const activeDescendant = {
    ...campus(),
    _id: "department-1",
    code: "CS",
    name: "Computer Science",
    type: "department",
    parentId: "faculty-1",
    ancestorIds: ["faculty-1"],
    depth: 1
  };
  const archivedDescendant = {
    ...activeDescendant,
    _id: "department-2",
    code: "MATH",
    name: "Mathematics",
    status: "archived"
  };
  const { context, calls, service, principal, session } = setupReparent(
    current, newParent, [activeDescendant, archivedDescendant]
  );
  const moved = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.reparent("faculty-1", {
    newParentId: "campus-2",
    expectedUpdatedAt: current.updatedAt.toISOString()
  }));

  assert.equal(moved.parentId, "campus-2");
  assert.deepEqual(moved.ancestorIds, ["campus-2"]);
  assert.equal(moved.depth, 1);
  assert.deepEqual(calls.descendantQueries[0].filter, { ancestorIds: "faculty-1" });
  assert.equal(calls.descendantQueries[0].session, session);
  assert.equal(calls.updates.length, 4);
  assert.equal(calls.updates[0].filter._id, "campus-2");
  assert.equal(calls.updates[1].filter._id, "faculty-1");
  assert.deepEqual(calls.updates[2].update.$set.ancestorIds, ["campus-2", "faculty-1"]);
  assert.deepEqual(calls.updates[3].update.$set.ancestorIds, ["campus-2", "faculty-1"]);
  assert.equal(calls.updates[2].update.$set.status, undefined);
  assert.equal(calls.updates[3].update.$set.status, undefined);
  assert.equal(calls.events.length, 1);
  assert.equal(calls.events[0].event.eventType, "academic.organization.reparented");
  assert.equal(calls.events[0].event.payload.affectedDescendantCount, 2);
  assert.equal(calls.events[0].session, session);
});

test("rejects stale reparenting and missing permission without writes", async () => {
  const current = {
    ...campus(),
    _id: "faculty-1",
    type: "faculty",
    parentId: null
  };
  const newParent = { ...campus(), _id: "campus-2" };
  const stale = setupReparent(current, newParent);
  await assert.rejects(
    stale.context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal: stale.principal
    }, () => stale.service.reparent("faculty-1", {
      newParentId: "campus-2",
      expectedUpdatedAt: "2026-01-01T00:00:00.000Z"
    })),
    /changed before reparenting/
  );
  assert.equal(stale.calls.updates.length, 0);
  assert.equal(stale.calls.events.length, 0);

  const unauthorized = setupReparent(current, newParent, [], ["academic.organization.read"]);
  await assert.rejects(
    unauthorized.context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal: unauthorized.principal
    }, () => unauthorized.service.reparent("faculty-1", {
      newParentId: "campus-2",
      expectedUpdatedAt: current.updatedAt.toISOString()
    })),
    ForbiddenException
  );
  assert.equal(unauthorized.calls.updates.length, 0);
  assert.equal(unauthorized.calls.events.length, 0);
});
