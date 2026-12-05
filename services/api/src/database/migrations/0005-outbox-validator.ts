import { defineMigration } from "./define-migration";

export const hardenOutboxValidatorMigration = defineMigration({
  version: "0005",
  name: "align-transactional-outbox-validator",
  async up(database) {
    // Exhaust the filtered cursor so its server-side resources are released.
    const collections = await database.listCollections(
      { name: "outbox_events" },
      { nameOnly: true }
    ).toArray();
    if (collections.length === 0) {
      throw new Error("The outbox collection must exist before its validator can be upgraded.");
    }

    await database.command({
      collMod: "outbox_events",
      validator: {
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
      },
      validationLevel: "strict",
      validationAction: "error"
    });
  }
});
