import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const sessionValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "courseOfferingId", "calendarId", "termCode", "title", "startsAt", "endsAt", "status", "revision", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$" },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      calendarId: { bsonType: "string", minLength: 1, maxLength: 128 },
      termCode: { bsonType: "string", pattern: "^[A-Z0-9_-]{1,24}$" },
      title: { bsonType: "string", minLength: 2, maxLength: 160 },
      startsAt: { bsonType: "date" },
      endsAt: { bsonType: "date" },
      status: { enum: ["scheduled", "open", "closed", "cancelled"] },
      revision: { bsonType: "int", minimum: 1 },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      closedAt: { bsonType: "date" },
      cancelledAt: { bsonType: "date" },
      cancellationReason: { bsonType: "string", minLength: 10, maxLength: 500 }
    }
  }
};

const recordValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "sessionId", "courseOfferingId", "enrollmentId", "studentResourceId", "status", "revision", "recordedBy", "recordedAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 512 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      sessionId: { bsonType: "string", pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$" },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      enrollmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
      studentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      status: { enum: ["present", "late", "absent", "excused"] },
      revision: { bsonType: "int", minimum: 1 },
      recordedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      recordedAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      reason: { bsonType: "string", minLength: 10, maxLength: 500 }
    }
  }
};

export const learningAttendanceMigration = defineMigration({
  version: "0059",
  name: "create-tenant-scoped-learning-attendance",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    const calendars = await database.listCollections({ name: "academic_calendars" }, { nameOnly: false }).next();
    const offerings = await database.listCollections({ name: "academic_course_offerings" }, { nameOnly: false }).next();
    const resources = await database.listCollections({ name: "tenant_resource_registry" }, { nameOnly: false }).next();
    if (!outbox || !calendars || !offerings || !resources) {
      throw new Error("Learning attendance migration requires outbox, academic calendar, course offering and tenant resource foundations.");
    }
    const definitions = [
      { name: "learning_attendance_sessions", validator: sessionValidator },
      { name: "learning_attendance_records", validator: recordValidator }
    ];
    for (const definition of definitions) {
      const existing = await database.listCollections({ name: definition.name }, { nameOnly: false }).next();
      if (!existing) {
        await database.createCollection(definition.name, {
          validator: definition.validator, validationLevel: "strict", validationAction: "error"
        });
      } else if (!existing.options?.validator ||
        !isDeepStrictEqual(existing.options.validator, definition.validator) ||
        existing.options.validationLevel !== "strict" ||
        existing.options.validationAction !== "error") {
        throw new Error("Learning attendance migration requires the exact strict validator for " + definition.name + "; existing collection was not modified.");
      }
    }
    const sessions = database.collection("learning_attendance_sessions");
    await sessions.createIndex(
      { tenantId: 1, courseOfferingId: 1, startsAt: 1, _id: 1 },
      { name: "ix_attendance_sessions_offering_start" }
    );
    await sessions.createIndex(
      { tenantId: 1, calendarId: 1, termCode: 1, status: 1 },
      { name: "ix_attendance_sessions_term_status" }
    );
    const records = database.collection("learning_attendance_records");
    await records.createIndex(
      { tenantId: 1, sessionId: 1, enrollmentId: 1 },
      { name: "uq_attendance_record_session_enrollment", unique: true }
    );
    await records.createIndex(
      { tenantId: 1, studentResourceId: 1, updatedAt: -1, _id: 1 },
      { name: "ix_attendance_records_student_history" }
    );
  }
});
