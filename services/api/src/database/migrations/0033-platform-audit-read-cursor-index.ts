import { defineMigration } from "./define-migration";

export const platformAuditReadCursorIndexMigration = defineMigration({
  version: "0033",
  name: "add-platform-audit-read-cursor-index",
  async up(database) {
    await database.collection("platform_audit_events").createIndex(
      { occurredAt: -1, _id: -1 },
      { name: "ix_platform_audit_event_cursor" }
    );
  }
});
