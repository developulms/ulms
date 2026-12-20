import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const audienceValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "noticeId", "matchMode", "roleCodes", "cohortIds", "userIds", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      noticeId: { bsonType: "string", minLength: 36, maxLength: 36 },
      matchMode: { enum: ["any", "all"] },
      roleCodes: { bsonType: "array", maxItems: 200, uniqueItems: true, items: { bsonType: "string", minLength: 2, maxLength: 64 } },
      cohortIds: { bsonType: "array", maxItems: 200, uniqueItems: true, items: { bsonType: "string", minLength: 1, maxLength: 128 } },
      userIds: { bsonType: "array", maxItems: 200, uniqueItems: true, items: { bsonType: "string", minLength: 1, maxLength: 128 } },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

export const tenantNoticeAudiencesMigration = defineMigration({
  version: "0057",
  name: "create-tenant-notice-audience-policies",
  async up(database: Db) {
    const notices = await database.listCollections({ name: "tenant_notices" }, { nameOnly: false }).next();
    if (!notices?.options?.validator || notices.options.validationLevel !== "strict" || notices.options.validationAction !== "error") {
      throw new Error("Notice audience migration requires the strict tenant notice migration first.");
    }
    const existing = await database.listCollections({ name: "tenant_notice_audiences" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("tenant_notice_audiences", {
        validator: audienceValidator, validationLevel: "strict", validationAction: "error"
      });
    } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, audienceValidator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Notice audience migration requires the exact strict schema validator; existing collection was not modified.");
    }
    const collection = database.collection("tenant_notice_audiences");
    await collection.createIndex({ tenantId: 1, noticeId: 1 }, { name: "uq_tenant_notice_audience", unique: true });
    await collection.createIndex({ tenantId: 1, roleCodes: 1 }, { name: "ix_notice_audience_roles" });
    await collection.createIndex({ tenantId: 1, cohortIds: 1 }, { name: "ix_notice_audience_cohorts" });
    await collection.createIndex({ tenantId: 1, userIds: 1 }, { name: "ix_notice_audience_users" });
  }
});
