import { randomUUID } from "node:crypto";
import type { Document } from "mongodb";
import { defineMigration } from "./define-migration";

interface ActiveCourseOfferingMigrationDocument extends Document {
  _id: string;
  tenantId: string;
  code: string;
  title: string;
  status: string;
  createdAt?: Date;
}

interface EnrollmentResourceMigrationDocument extends Document {
  _id: string;
  tenantId: string;
  resourceType: string;
  resourceId: string;
  displayName: string;
  status: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export const activeEnrollmentUniquenessMigration = defineMigration({
  version: "0029",
  name: "enforce-one-active-enrollment-per-student-offering",
  async up(database) {
    const resources = database.collection<EnrollmentResourceMigrationDocument>("tenant_resource_registry");
    const offerings = await database.collection<ActiveCourseOfferingMigrationDocument>("academic_course_offerings").find({ status: "active" }).toArray();
    for (const offering of offerings) {
      const existing = await resources.findOne({
        tenantId: offering.tenantId,
        resourceType: "course_offering",
        resourceId: offering._id
      });
      const now = new Date();
      const displayName = offering.code + " · " + offering.title;
      if (existing) {
        if (existing.status !== "active" || existing.displayName !== displayName) {
          await resources.updateOne(
            { _id: existing._id, tenantId: offering.tenantId },
            { $set: { status: "active", displayName, updatedAt: now } }
          );
        }
      } else {
        await resources.insertOne({
          _id: randomUUID(),
          tenantId: offering.tenantId,
          resourceType: "course_offering",
          resourceId: offering._id,
          displayName,
          status: "active",
          createdBy: "migration-0029",
          createdAt: offering.createdAt instanceof Date ? offering.createdAt : now,
          updatedAt: now
        });
      }
    }
    await resources.createIndex(
      { tenantId: 1, parentResourceType: 1, parentResourceId: 1, studentResourceId: 1 },
      {
        unique: true,
        partialFilterExpression: {
          resourceType: "enrollment",
          status: "active",
          studentResourceId: { $type: "string" }
        },
        name: "uq_active_enrollment_student_offering"
      }
    );
  }
});
