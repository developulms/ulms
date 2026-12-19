import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const COLLECTION = "platform_admin_grants";
const HOSTING_PERMISSION = "platform.hosting.manage";

export const platformHostingGrantPermissionMigration = defineMigration({
  version: "0050",
  name: "allow-platform-hosting-management-grants",
  async up(database: Db) {
    const existing = await database.listCollections({ name: COLLECTION }, { nameOnly: false }).next();
    if (!existing?.options?.validator?.$jsonSchema) {
      throw new Error("Platform hosting permission migration requires the existing strict platform-admin grant validator.");
    }
    const currentValidator = existing.options.validator;
    const schema = currentValidator.$jsonSchema;
    const properties = schema.properties;
    const permission = properties?.permission;
    if (!permission || !Array.isArray(permission.enum) ||
        !permission.enum.every((value: unknown) => typeof value === "string")) {
      throw new Error("Platform-admin grant permission enum is missing or malformed.");
    }
    const enumValues = permission.enum as string[];
    const requiredPermissions = [
      "tenant.lifecycle.manage", "tenant.configuration.manage", "platform.policy.manage",
      "platform.configuration.manage", "identity.platform_access.manage", "platform.action.approve",
      "platform.grant.manage", "platform.demo_data.manage", "audit.read", "audit.export"
    ];
    if (!requiredPermissions.every(value => enumValues.includes(value))) {
      throw new Error("Platform-admin grant validator does not match the known permission baseline.");
    }
    const updatedValidator = {
      ...currentValidator,
      $jsonSchema: {
        ...schema,
        properties: {
          ...properties,
          permission: {
            ...permission,
            enum: enumValues.includes(HOSTING_PERMISSION)
              ? enumValues
              : [...enumValues, HOSTING_PERMISSION]
          }
        }
      }
    };
    await database.command({
      collMod: COLLECTION,
      validator: updatedValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
  }
});
