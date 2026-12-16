import { defineMigration } from "./define-migration";

const activityValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "subjectId", "eventType", "aggregateType", "aggregateId", "occurredAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 1, maxLength: 128 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      subjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      eventType: { bsonType: "string", minLength: 3, maxLength: 128 },
      aggregateType: { bsonType: "string", minLength: 1, maxLength: 128 },
      aggregateId: { bsonType: "string", minLength: 1, maxLength: 256 },
      occurredAt: { bsonType: "date" }
    }
  }
};

export const tenantActivityEventsMigration = defineMigration({
  version: "0039",
  name: "create-tenant-subject-activity-projection",
  async up(database) {
    const existing = await database.listCollections(
      { name: "tenant_activity_events" },
      { nameOnly: true }
    ).next();
    if (!existing) {
      await database.createCollection("tenant_activity_events", {
        validator: activityValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      await database.command({
        collMod: "tenant_activity_events",
        validator: activityValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    const collection = database.collection("tenant_activity_events");
    await collection.createIndex(
      { tenantId: 1, subjectId: 1, occurredAt: -1, _id: -1 },
      { name: "ix_tenant_activity_subject_timeline" }
    );
    await collection.createIndex(
      { tenantId: 1, _id: 1 },
      { name: "uq_tenant_activity_event_id", unique: true }
    );
  }
});
