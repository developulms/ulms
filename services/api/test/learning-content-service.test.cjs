const test = require("node:test");
const assert = require("node:assert/strict");
const { ConflictException, ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { LearningContentService } = require("../dist/learning/learning-content.service");

const grants = ["learning.content.read", "learning.content.manage", "learning.content.publish"];
function matches(row, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$or") return expected.some(branch => matches(row, branch));
    if (expected && typeof expected === "object" && "$in" in expected) return expected.$in.includes(row[key]);
    if (expected && typeof expected === "object" && "$ne" in expected) return row[key] !== expected.$ne;
    return row[key] === expected;
  });
}
function setup(permissions = grants, owner = "instructor-1") {
  const context = new TenantContextService();
  const now = new Date("2026-12-20T10:00:00.000Z");
  const offerings = new Map([["offering-1", {
    _id: "resource-1", tenantId: "university-a", resourceType: "course_offering",
    resourceId: "offering-1", status: "active"
  }]]);
  const items = new Map();
  const versions = new Map();
  const calls = { itemInserts: [], versionInserts: [], events: [] };
  const session = { id: "learning-content-transaction" };
  const collection = (map, inserts) => ({
    findOne: async (filter) => [...map.values()].find(row => matches(row, filter)) ?? null,
    find: (filter) => {
      let rows = [...map.values()].filter(row => matches(row, filter));
      const cursor = {
        sort: spec => { rows = rows.sort((a,b) => {
          for (const [key, direction] of Object.entries(spec)) {
            const av = a[key], bv = b[key];
            if (av < bv) return -direction;
            if (av > bv) return direction;
          }
          return 0;
        }); return cursor; },
        limit: n => { rows = rows.slice(0,n); return cursor; },
        toArray: async () => rows
      };
      return cursor;
    },
    insertOne: async (doc, activeSession) => {
      map.set(doc._id, doc); inserts.push({ doc, session: activeSession }); return { acknowledged: true };
    },
    updateOne: async (filter, update, activeSession) => {
      const row = [...map.values()].find(value => matches(value, filter));
      if (!row) return { matchedCount: 0, modifiedCount: 0 };
      for (const [key, value] of Object.entries(update.$set ?? {})) row[key] = value;
      return { matchedCount: 1, modifiedCount: 1 };
    }
  });
  const collections = {
    forCollection: name => name === "tenant_resource_registry" ? collection(offerings, []) :
      name === "learning_content_items" ? collection(items, calls.itemInserts) :
      collection(versions, calls.versionInserts)
  };
  const mongo = { withTransaction: async operation => operation(session) };
  const outbox = { append: async (event, activeSession) => {
    calls.events.push({ event, session: activeSession }); return "learning-content-event";
  }};
  const service = new LearningContentService(mongo, context, new AuthorizationService(context), outbox, collections);
  const principal = { subjectId: "instructor-1", tenantIds: ["university-a"], permissions };
  const run = operation => context.run({ tenantId: "university-a", subjectId: "instructor-1", principal }, operation);
  return { service, run, items, versions, calls, session };
}

test("creates tenant-scoped draft content and transactional outbox event", async () => {
  const { service, run, items, versions, calls, session } = setup();
  const result = await run(() => service.create({
    courseOfferingId: "offering-1", contentType: "document", title: "Week one",
    body: "Course introduction."
  }));
  assert.equal(result.status, "draft");
  assert.equal(result.draft.version, 1);
  assert.equal(items.size, 1);
  assert.equal(versions.size, 1);
  assert.equal(calls.itemInserts[0].session, session);
  assert.equal(calls.versionInserts[0].session, session);
  assert.equal(calls.events[0].event.eventType, "learning.content.created");
});

test("supersedes prior drafts, publishes only the latest version and preserves version history", async () => {
  const { service, run, items, versions, calls } = setup();
  const created = await run(() => service.create({
    courseOfferingId: "offering-1", contentType: "document", title: "Week one",
    body: "Initial draft."
  }));
  const revised = await run(() => service.revise(created._id, {
    body: "Revised draft.", expectedUpdatedAt: created.updatedAt.toISOString()
  }));
  assert.equal(revised.draft.version, 2);
  assert.equal([...versions.values()].find(row => row.version === 1).status, "superseded");
  const published = await run(() => service.publish(created._id));
  assert.equal(published.currentPublishedVersion, 2);
  assert.equal(published.status, "published");
  assert.equal([...versions.values()].find(row => row.version === 2).status, "published");
  assert.equal(items.get(created._id).currentPublishedVersion, 2);
  assert.deepEqual(calls.events.map(entry => entry.event.eventType), [
    "learning.content.created", "learning.content.version.created", "learning.content.published"
  ]);
});

test("rejects stale revisions and non-owner content changes", async () => {
  const { service, run } = setup();
  const created = await run(() => service.create({
    courseOfferingId: "offering-1", contentType: "document", title: "Week one", body: "Notes."
  }));
  await assert.rejects(run(() => service.revise(created._id, {
    title: "Stale", expectedUpdatedAt: "2026-12-19T10:00:00.000Z"
  })), ConflictException);
  const denied = setup();
  const foreign = await denied.run(() => denied.service.create({
    courseOfferingId: "offering-1", contentType: "document", title: "Owned elsewhere", body: "Notes."
  }));
  denied.items.get(foreign._id).createdBy = "another-instructor";
  await assert.rejects(denied.run(() => denied.service.archive(foreign._id)), ForbiddenException);
});
