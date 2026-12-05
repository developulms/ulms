import { defineMigration } from "./define-migration";

export const subjectRevocationsMigration = defineMigration({
  version: "0009",
  name: "create-oidc-subject-session-revocations",
  async up(database) {
    const exists = await database.listCollections(
      { name: "platform_subject_revocations" },
      { nameOnly: true }
    ).hasNext();

    const validator = {
      $jsonSchema: {
        bsonType: "object",
        required: [
          "_id", "actorId", "reason", "correlationId",
          "revokedBefore", "updatedAt"
        ],
        properties: {
          _id: { bsonType: "string", minLength: 1, maxLength: 128 },
          actorId: { bsonType: "string", minLength: 1, maxLength: 128 },
          reason: { bsonType: "string", minLength: 2, maxLength: 500 },
          correlationId: { bsonType: "string", minLength: 1, maxLength: 128 },
          revokedBefore: { bsonType: "date" },
          updatedAt: { bsonType: "date" }
        }
      }
    };

    if (!exists) {
      await database.createCollection("platform_subject_revocations", {
        validator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      await database.command({
        collMod: "platform_subject_revocations",
        validator,
        validationLevel: "strict",
        validationAction: "error"
      });
    }

    await database.collection("platform_subject_revocations").createIndex(
      { revokedBefore: 1 },
      { name: "ix_platform_subject_revocations_cutoff" }
    );
  }
});
