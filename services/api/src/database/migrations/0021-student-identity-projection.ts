import { isDeepStrictEqual } from "node:util";
import type { Document } from "mongodb";
import { defineMigration } from "./define-migration";

export const PREVIOUS_INSTITUTIONAL_RESOURCE_VALIDATOR: Document = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "_id", "tenantId", "resourceType", "resourceId", "displayName",
      "status", "createdBy", "createdAt", "updatedAt"
    ],
    properties: {
      _id: { bsonType: "string", minLength: 1, maxLength: 128 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      resourceType: {
        enum: [
          "student", "enrollment", "staff", "course_offering",
          "academic_program", "organization", "department", "faculty"
        ]
      },
      resourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      displayName: { bsonType: "string", minLength: 1, maxLength: 200 },
      parentResourceType: {
        enum: [
          "student", "enrollment", "staff", "course_offering",
          "academic_program", "organization", "department", "faculty"
        ]
      },
      parentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      status: { enum: ["active", "archived"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

export const STUDENT_IDENTITY_RESOURCE_VALIDATOR: Document = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "_id", "tenantId", "resourceType", "resourceId", "displayName",
      "status", "createdBy", "createdAt", "updatedAt"
    ],
    properties: {
      _id: { bsonType: "string", minLength: 1, maxLength: 128 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      resourceType: {
        enum: [
          "student", "enrollment", "staff", "course_offering",
          "academic_program", "organization", "department", "faculty"
        ]
      },
      resourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      displayName: { bsonType: "string", minLength: 1, maxLength: 200 },
      parentResourceType: {
        enum: [
          "student", "enrollment", "staff", "course_offering",
          "academic_program", "organization", "department", "faculty"
        ]
      },
      parentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      status: { enum: ["active", "archived"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      // Trusted provisioning may attach this explicit link to an enrollment.
      studentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      // Student number is optional and is returned only by the separately authorized projection.
      studentNumber: { bsonType: "string", minLength: 1, maxLength: 64 }
    }
  }
};

export const studentIdentityProjectionMigration = defineMigration({
  version: "0021",
  name: "extend-resource-registry-for-trusted-student-identity-projection",
  async up(database) {
    const existing = await database.listCollections(
      { name: "tenant_resource_registry" },
      { nameOnly: false }
    ).next();
    if (!existing) {
      throw new Error("Student identity projection requires the institutional resource registry migration first.");
    }

    const current = existing.options?.validator;
    const strict = existing.options?.validationLevel === "strict";
    const reject = existing.options?.validationAction === "error";
    if (isDeepStrictEqual(current, STUDENT_IDENTITY_RESOURCE_VALIDATOR)) {
      if (!strict || !reject) {
        throw new Error("Student identity projection requires strict resource validation.");
      }
    } else if (isDeepStrictEqual(current, PREVIOUS_INSTITUTIONAL_RESOURCE_VALIDATOR) && strict && reject) {
      await database.command({
        collMod: "tenant_resource_registry",
        validator: STUDENT_IDENTITY_RESOURCE_VALIDATOR,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      throw new Error("Student identity projection requires the exact previous strict resource registry validator.");
    }

    await database.collection("tenant_resource_registry").createIndex(
      { tenantId: 1, studentNumber: 1 },
      {
        name: "uq_tenant_student_number",
        unique: true,
        partialFilterExpression: {
          resourceType: "student",
          studentNumber: { $type: "string" }
        }
      }
    );
  }
});
