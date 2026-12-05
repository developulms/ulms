import { defineMigration } from "./define-migration";

export const tokenRevocationsMigration = defineMigration({
  version: "0008",
  name: "create-oidc-token-revocations",
  async up(database) {
    const exists = await database.listCollections(
      { name: "platform_token_revocations" },
      { nameOnly: true }
    ).hasNext();

    const validator = {
      $jsonSchema: {
        bsonType: "object",
        required: [
          "_id", "subjectId", "actorId", "reason",
          "correlationId", "revokedAt", "expiresAt"
        ],
        properties: {
          _id: { bsonType: "string", minLength: 1, maxLength: 128 },
          subjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
          actorId: { bsonType: "string", minLength: 1, maxLength: 128 },
          reason: { bsonType: "string", minLength: 2, maxLength: 500 },
          correlationId: { bsonType: "string", minLength: 1, maxLength: 128 },
          revokedAt: { bsonType: "date" },
          expiresAt: { bsonType: "date" }
        }
      }
    };

    if (!exists) {
      await database.createCollection("platform_token_revocations", {
        validator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      await database.command({
        collMod: "platform_token_revocations",
        validator,
        validationLevel: "strict",
        validationAction: "error"
      });
    }

    const revocations = database.collection("platform_token_revocations");
    await revocations.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: "ttl_platform_token_revocations_expiry" }
    );
    await revocations.createIndex(
      { subjectId: 1, expiresAt: 1 },
      { name: "ix_platform_token_revocations_subject_expiry" }
    );
  }
});
