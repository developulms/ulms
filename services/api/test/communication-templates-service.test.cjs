const test = require("node:test");
const assert = require("node:assert/strict");
const { ConflictException, ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { CommunicationTemplatesService } = require("../dist/notifications/templates.service");

const grants = ["communications.template.read", "communications.template.manage", "communications.template.publish"];

function setup(permissions = grants) {
  const context = new TenantContextService();
  const templates = new Map();
  const versions = new Map();
  const calls = { templateInserts: [], versionInserts: [], events: [] };
  const session = { id: "template-transaction" };
  const templateCollection = {
    insertOne: async (document, activeSession) => {
      templates.set(document._id, document);
      calls.templateInserts.push({ document, session: activeSession });
      return { acknowledged: true };
    },
    findOne: async filter => [...templates.values()].find(item => item._id === filter._id) ?? null,
    find: filter => ({
      sort: () => ({ limit: () => ({ toArray: async () => [...templates.values()].filter(item => item.status === filter.status) }) })
    }),
    updateOne: async (filter, update) => {
      const current = templates.get(filter._id);
      if (!current || current.updatedAt.getTime() !== filter.updatedAt.getTime() || current.status !== filter.status) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(current, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    }
  };
  const versionCollection = {
    insertOne: async (document, activeSession) => {
      versions.set(document.templateId + ":" + document.version, document);
      calls.versionInserts.push({ document, session: activeSession });
      return { acknowledged: true };
    },
    findOne: async filter => versions.get(filter.templateId + ":" + filter.version) ?? null,
    find: filter => ({
      sort: () => ({ limit: () => ({ toArray: async () => [...versions.values()].filter(item => item.templateId === filter.templateId).sort((a,b) => b.version-a.version) }) })
    }),
    updateOne: async (filter, update) => {
      const current = [...versions.values()].find(item => item._id === filter._id && item.status === filter.status);
      if (!current) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(current, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    }
  };
  const mongo = { withTransaction: async operation => operation(session) };
  const outbox = { append: async (event, activeSession) => {
    calls.events.push({ event, session: activeSession });
    return "template-event-1";
  }};
  const service = new CommunicationTemplatesService(
    mongo, context, new AuthorizationService(context),
    { forCollection: name => name === "tenant_communication_templates" ? templateCollection : versionCollection },
    outbox
  );
  const principal = { subjectId: "comms-admin", tenantIds: ["university-a"], permissions };
  const run = operation => context.run({ tenantId: "university-a", subjectId: "comms-admin", principal }, operation);
  return { service, run, templates, versions, calls, session };
}

const input = {
  code: "enrolment-confirmation", name: "Enrolment confirmation", locale: "en-GB",
  subject: "Welcome {{studentName}}", body: "Reference {{reference}}",
  variables: ["studentName", "reference"]
};

test("creates a tenant template and immutable first draft version transactionally", async () => {
  const { service, run, calls, session } = setup();
  const result = await run(() => service.create(input));
  assert.equal(result.template.tenantId, "university-a");
  assert.equal(result.template.currentPublishedVersion, null);
  assert.equal(result.version.version, 1);
  assert.equal(result.version.status, "draft");
  assert.equal(calls.templateInserts[0].session, session);
  assert.equal(calls.versionInserts[0].session, session);
  assert.equal(calls.events[0].event.eventType, "communications.template.created");
});

test("appends version history and publishes a draft version with optimistic concurrency", async () => {
  const { service, run, versions, templates, calls } = setup();
  const created = await run(() => service.create(input));
  const next = await run(() => service.createVersion(created.template._id, {
    subject: "Welcome back {{studentName}}",
    body: "Your new reference is {{reference}}.",
    variables: ["studentName", "reference"],
    expectedUpdatedAt: created.template.updatedAt.toISOString()
  }));
  assert.equal(next.version, 2);
  assert.equal(next.status, "draft");
  const template = templates.get(created.template._id);
  const published = await run(() => service.publishVersion(created.template._id, 2, {
    expectedUpdatedAt: template.updatedAt.toISOString()
  }));
  assert.equal(published.status, "published");
  assert.equal(templates.get(created.template._id).currentPublishedVersion, 2);
  assert.equal(versions.get(created.template._id + ":1").status, "draft");
  assert.equal(versions.get(created.template._id + ":2").status, "published");
  assert.equal(calls.events.at(-1).event.eventType, "communications.template.version.published");
});

test("rejects stale version writes and missing permissions", async () => {
  const stale = setup();
  const created = await stale.run(() => stale.service.create(input));
  await assert.rejects(stale.run(() => stale.service.createVersion(created.template._id, {
    subject: "Updated {{studentName}}", body: "Ref {{reference}}",
    variables: ["studentName", "reference"], expectedUpdatedAt: "2026-01-01T00:00:00.000Z"
  })), ConflictException);
  assert.equal(stale.calls.versionInserts.length, 1);

  const denied = setup(["communications.template.read"]);
  await assert.rejects(denied.run(() => denied.service.create(input)), ForbiddenException);
  assert.equal(denied.calls.templateInserts.length, 0);
});
