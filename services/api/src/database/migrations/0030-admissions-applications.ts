import { isDeepStrictEqual } from "node:util";
import { defineMigration } from "./define-migration";

const intakeValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "programId", "code", "name", "opensAt", "closesAt", "minimumQualificationScore", "acceptedQualificationCodes", "status", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 1, maxLength: 128 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      programId: { bsonType: "string", minLength: 1, maxLength: 128 },
      code: { bsonType: "string", pattern: "^[A-Z0-9][A-Z0-9_-]{1,31}$" },
      name: { bsonType: "string", minLength: 3, maxLength: 160 },
      opensAt: { bsonType: "date" },
      closesAt: { bsonType: "date" },
      minimumQualificationScore: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 100 },
      acceptedQualificationCodes: { bsonType: "array", minItems: 1, maxItems: 30, uniqueItems: true, items: { bsonType: "string", pattern: "^[A-Z0-9][A-Z0-9._-]{1,31}$" } },
      status: { enum: ["draft", "open", "closed"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      openedAt: { bsonType: "date" },
      openedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      closedAt: { bsonType: "date" },
      closedBy: { bsonType: "string", minLength: 1, maxLength: 128 }
    }
  }
};

const applicationValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "intakeId", "programId", "applicantSubjectId", "applicantName", "contactEmail", "qualificationCode", "qualificationScore", "eligibilityStatus", "eligibilityReasons", "status", "submittedAt", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 1, maxLength: 128 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      intakeId: { bsonType: "string", minLength: 1, maxLength: 128 },
      programId: { bsonType: "string", minLength: 1, maxLength: 128 },
      applicantSubjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      applicantName: { bsonType: "string", minLength: 2, maxLength: 120 },
      contactEmail: { bsonType: "string", minLength: 3, maxLength: 255 },
      qualificationCode: { bsonType: "string", pattern: "^[A-Z0-9][A-Z0-9._-]{1,31}$" },
      qualificationScore: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 100 },
      eligibilityStatus: { enum: ["eligible", "ineligible"] },
      eligibilityReasons: { bsonType: "array", maxItems: 5, items: { bsonType: "string", minLength: 1, maxLength: 200 } },
      status: { enum: ["submitted", "under_review", "accepted", "rejected", "withdrawn"] },
      submittedAt: { bsonType: "date" },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      reviewStartedAt: { bsonType: "date" },
      reviewStartedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      decidedAt: { bsonType: "date" },
      decidedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      decisionReason: { bsonType: "string", minLength: 5, maxLength: 500 },
      withdrawnAt: { bsonType: "date" },
      withdrawalReason: { bsonType: "string", minLength: 5, maxLength: 500 }
    }
  }
};

async function ensureCollection(database: import("mongodb").Db, name: string, validator: object): Promise<void> {
  const existing = await database.listCollections({ name }, { nameOnly: false }).next();
  if (!existing) {
    await database.createCollection(name, { validator, validationLevel: "strict", validationAction: "error" });
  } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) ||
    existing.options?.validationLevel !== "strict" || existing.options?.validationAction !== "error") {
    throw new Error(`Admissions migration requires the exact strict validator for ${name}.`);
  }
}

export const admissionsApplicationsMigration = defineMigration({
  version: "0030",
  name: "create-tenant-admissions-intakes-and-applications",
  async up(database) {
    await ensureCollection(database, "admissions_intakes", intakeValidator);
    await ensureCollection(database, "admission_applications", applicationValidator);
    const intakes = database.collection("admissions_intakes");
    const applications = database.collection("admission_applications");
    await intakes.createIndex({ tenantId: 1, programId: 1, code: 1 }, { unique: true, name: "uq_admissions_intake_program_code" });
    await intakes.createIndex({ tenantId: 1, status: 1, opensAt: 1, closesAt: 1 }, { name: "ix_admissions_intake_window" });
    await applications.createIndex({ tenantId: 1, intakeId: 1, applicantSubjectId: 1 }, { unique: true, name: "uq_admission_application_applicant_intake" });
    await applications.createIndex({ tenantId: 1, intakeId: 1, status: 1, submittedAt: 1, _id: 1 }, { name: "ix_admission_application_review_queue" });
    await applications.createIndex({ tenantId: 1, applicantSubjectId: 1, submittedAt: -1, _id: 1 }, { name: "ix_admission_application_self_history" });
  }
});
