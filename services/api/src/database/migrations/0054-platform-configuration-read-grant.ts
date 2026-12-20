import { defineMigration } from "./define-migration";

const grantValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["actorId", "permission", "status", "validFrom", "validUntil"],
    properties: {
      _id: { bsonType: "objectId" },
      actorId: { bsonType: "string", minLength: 1, maxLength: 256 },
      permission: {
        enum: [
          "tenant.lifecycle.manage", "tenant.configuration.manage", "platform.policy.manage",
          "platform.configuration.manage", "platform.configuration.read", "identity.platform_access.manage",
          "platform.action.approve", "platform.grant.manage", "platform.demo_data.manage",
          "audit.read", "audit.export"
        ]
      },
      status: { enum: ["ACTIVE", "SUSPENDED", "REVOKED"] },
      validFrom: { bsonType: "date" },
      validUntil: { bsonType: "date" },
      grantedBy: { bsonType: "string", minLength: 1, maxLength: 256 },
      grantReference: { bsonType: "string", minLength: 1, maxLength: 128 }
    }
  }
};

export const platformConfigurationReadGrantMigration = defineMigration({
  version: "0054",
  name: "platform-configuration-read-grant",
  async up(database) {
    const exists = await database.listCollections(
      { name: "platform_admin_grants" },
      { nameOnly: true }
    ).hasNext();
    if (!exists) throw new Error("Platform configuration read grant migration requires platform_admin_grants.");
    await database.command({
      collMod: "platform_admin_grants",
      validator: grantValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
  }
});
