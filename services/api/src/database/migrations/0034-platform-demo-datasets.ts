import { defineMigration } from "./define-migration";

const datasetValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["datasetId", "name", "description", "environment", "enabled", "hidden", "records"],
    properties: {
      _id: { bsonType: "objectId" },
      datasetId: { bsonType: "string", pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$" },
      name: { bsonType: "string", minLength: 1, maxLength: 120 },
      description: { bsonType: "string", maxLength: 500 },
      environment: { enum: ["TEST", "SANDBOX"] },
      enabled: { bsonType: "bool" },
      hidden: { bsonType: "bool" },
      records: {
        bsonType: "array",
        minItems: 1,
        maxItems: 500,
        items: {
          bsonType: "object",
          required: ["fixtureId", "entityType", "demoOnly", "displayName", "attributes"],
          properties: {
            fixtureId: { bsonType: "string", pattern: "^demo-[a-z0-9-]{2,59}$" },
            entityType: { enum: ["institution", "student", "course", "enrolment"] },
            demoOnly: { enum: [true] },
            displayName: { bsonType: "string", minLength: 1, maxLength: 160 },
            attributes: {
              bsonType: "object",
              additionalProperties: { bsonType: ["string", "int", "long", "double", "bool"] }
            }
          }
        }
      },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 256 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 256 }
    }
  }
};

export const platformDemoDatasetsMigration = defineMigration({
  version: "0034",
  name: "create-validated-platform-demo-dataset-catalogue",
  async up(database) {
    const existing = await database.listCollections(
      { name: "platform_demo_datasets" },
      { nameOnly: false }
    ).next();
    if (!existing) {
      await database.createCollection("platform_demo_datasets", {
        validator: datasetValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      await database.command({
        collMod: "platform_demo_datasets",
        validator: datasetValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    await database.collection("platform_demo_datasets").createIndex(
      { datasetId: 1 },
      { unique: true, name: "uq_platform_demo_dataset_id" }
    );
    await database.collection("platform_demo_datasets").createIndex(
      { environment: 1, enabled: 1, hidden: 1, datasetId: 1 },
      { name: "ix_platform_demo_dataset_inventory" }
    );
  }
});
