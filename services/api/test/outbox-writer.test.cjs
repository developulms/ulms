const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { OutboxWriter } = require("../dist/events/outbox-writer");

test("outbox writer derives tenant from trusted context and requires a transaction session", async () => {
  let inserted;
  const mongo = {
    db: {
      collection: (name) => {
        assert.equal(name, "outbox_events");
        return { insertOne: async (record, options) => { inserted = { record, options }; } };
      }
    }
  };
  const context = new TenantContextService();
  const writer = new OutboxWriter(mongo, context);
  const session = { hasEnded: false, inTransaction: () => true };

  await context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    await assert.rejects(
      writer.append({ eventType: "academic.grade.recorded", schemaVersion: 1, aggregateType: "grade", aggregateId: "grade-1", payload: {} }),
      /live MongoDB transaction session is required/
    );
    await writer.append({
      eventType: "academic.grade.recorded",
      schemaVersion: 1,
      aggregateType: "grade",
      aggregateId: "grade-1",
      payload: { gradeId: "grade-1" }
    }, session);
  });

  assert.equal(inserted.record.tenantId, "university-a");
  assert.equal(inserted.record.status, "pending");
  assert.equal(inserted.record.attempts, 0);
  assert.equal(inserted.options.session, session);
});
