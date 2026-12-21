import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const timetableValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "calendarId", "termCode", "timezone", "status", "slots", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 10, maxLength: 512 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      calendarId: { bsonType: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$" },
      termCode: { bsonType: "string", pattern: "^[A-Z0-9_-]{1,24}$" },
      timezone: { bsonType: "string", minLength: 1, maxLength: 100 },
      status: { enum: ["draft", "published"] },
      slots: {
        bsonType: "array",
        minItems: 1,
        maxItems: 2000,
        items: {
          bsonType: "object",
          required: ["id", "dayOfWeek", "startMinute", "endMinute", "staffIds", "cohortIds"],
          additionalProperties: false,
          properties: {
            id: { bsonType: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$" },
            dayOfWeek: { bsonType: "int", minimum: 1, maximum: 7 },
            startMinute: { bsonType: "int", minimum: 0, maximum: 1439 },
            endMinute: { bsonType: "int", minimum: 1, maximum: 1440 },
            roomId: { bsonType: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$" },
            staffIds: {
              bsonType: "array", maxItems: 100,
              items: { bsonType: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$" }
            },
            cohortIds: {
              bsonType: "array", maxItems: 100,
              items: { bsonType: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$" }
            }
          }
        }
      },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      publishedAt: { bsonType: "date" }
    }
  }
};

export const academicTimetablesMigration = defineMigration({
  version: "0052",
  name: "create-tenant-scoped-academic-timetables",
  async up(database: Db) {
    const calendars = await database.listCollections({ name: "academic_calendars" }, { nameOnly: false }).next();
    if (!calendars) {
      throw new Error("Academic timetable migration requires academic calendar storage first.");
    }

    const existing = await database.listCollections({ name: "academic_timetables" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("academic_timetables", {
        validator: timetableValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else if (!existing.options?.validator ||
      !isDeepStrictEqual(existing.options.validator, timetableValidator) ||
      existing.options.validationLevel !== "strict" ||
      existing.options.validationAction !== "error") {
      throw new Error("Academic timetable migration requires the exact strict timetable validator; existing collection was not modified.");
    }

    await database.collection("academic_timetables").createIndex(
      { tenantId: 1, updatedAt: -1, _id: 1 },
      { name: "ix_academic_timetable_tenant_updated" }
    );
  }
});
