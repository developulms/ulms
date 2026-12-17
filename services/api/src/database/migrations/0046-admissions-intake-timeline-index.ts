import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

export const admissionsIntakeTimelineIndexMigration = defineMigration({
  version: "0046",
  name: "add-admissions-intake-tenant-timeline-index",
  async up(database: Db) {
    await database.collection("admissions_intakes").createIndex(
      { tenantId: 1, opensAt: -1, _id: 1 },
      { name: "ix_admissions_intake_timeline" }
    );
  }
});
