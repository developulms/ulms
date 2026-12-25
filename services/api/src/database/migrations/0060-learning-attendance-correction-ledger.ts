import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const correctionValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "attendanceRecordId", "sessionId", "courseOfferingId", "enrollmentId",
      "studentResourceId", "fromStatus", "toStatus", "fromRevision", "toRevision", "reason", "changedBy", "changedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$" },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      attendanceRecordId: { bsonType: "string", minLength: 1, maxLength: 512 },
      sessionId: { bsonType: "string", pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$" },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      enrollmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
      studentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      fromStatus: { enum: ["present", "late", "absent", "excused"] },
      toStatus: { enum: ["present", "late", "absent", "excused"] },
      fromRevision: { bsonType: "int", minimum: 1 },
      toRevision: { bsonType: "int", minimum: 2 },
      reason: { bsonType: "string", minLength: 10, maxLength: 500 },
      changedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      changedAt: { bsonType: "date" }
    }
  }
};

export const learningAttendanceCorrectionLedgerMigration = defineMigration({
  version: "0060",
  name: "create-immutable-learning-attendance-correction-ledger",
  async up(database: Db) {
    const records = await database.listCollections({ name: "learning_attendance_records" }, { nameOnly: false }).next();
    if (!records) throw new Error("Attendance correction ledger requires the learning attendance records collection.");
    const definition = { name: "learning_attendance_corrections", validator: correctionValidator };
    const existing = await database.listCollections({ name: definition.name }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection(definition.name, {
        validator: definition.validator, validationLevel: "strict", validationAction: "error"
      });
    } else if (!existing.options?.validator ||
      !isDeepStrictEqual(existing.options.validator, definition.validator) ||
      existing.options.validationLevel !== "strict" ||
      existing.options.validationAction !== "error") {
      throw new Error("Attendance correction ledger requires the exact strict validator; existing collection was not modified.");
    }
    const ledger = database.collection(definition.name);
    await ledger.createIndex(
      { tenantId: 1, attendanceRecordId: 1, toRevision: 1 },
      { name: "uq_attendance_correction_record_revision", unique: true }
    );
    await ledger.createIndex(
      { tenantId: 1, studentResourceId: 1, changedAt: -1, _id: 1 },
      { name: "ix_attendance_correction_student_history" }
    );
  }
});
