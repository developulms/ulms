import { defineMigration } from "./define-migration";

const outboxValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "_id", "tenantId", "eventType", "schemaVersion", "aggregateType",
      "aggregateId", "payload", "status", "attempts", "occurredAt",
      "availableAt", "updatedAt"
    ],
    properties: {
      _id: { bsonType: "string" },
      tenantId: { bsonType: "string", minLength: 1 },
      eventType: { bsonType: "string", minLength: 3, maxLength: 128 },
      schemaVersion: { bsonType: "int", minimum: 1 },
      aggregateType: { bsonType: "string", minLength: 1, maxLength: 128 },
      aggregateId: { bsonType: "string", minLength: 1, maxLength: 256 },
      payload: { bsonType: "object" },
      status: { enum: ["pending", "processing", "retry", "published", "dead-letter"] },
      attempts: { bsonType: "int", minimum: 0 },
      occurredAt: { bsonType: "date" },
      availableAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      publishedAt: { bsonType: "date" },
      leaseOwner: { bsonType: "string" },
      leaseUntil: { bsonType: "date" },
      lastError: { bsonType: "string", maxLength: 1000 }
    }
  }
};

export const outboxEventsMigration = defineMigration({
  version: "0002",
  name: "create-transactional-outbox",
  async up(database) {
    const exists = await database.listCollections(
      { name: "outbox_events" },
      { nameOnly: true }
    ).hasNext();

    if (!exists) {
      await database.createCollection("outbox_events", {
        validator: outboxValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      // Existing collections must receive the same strict validator as new ones;
      // otherwise deployment history silently changes the data contract.
      await database.command({
        collMod: "outbox_events",
        validator: outboxValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    }

    const outbox = database.collection("outbox_events");
    await outbox.createIndex(
      { status: 1, availableAt: 1, occurredAt: 1 },
      { name: "ix_outbox_dispatch" }
    );
    await outbox.createIndex(
      { tenantId: 1, occurredAt: -1 },
      { name: "ix_outbox_tenant_history" }
    );
  }
});
