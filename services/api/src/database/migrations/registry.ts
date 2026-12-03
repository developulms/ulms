import { tenantRegistryMigration } from "./0001-tenant-registry";
import { outboxEventsMigration } from "./0002-transactional-outbox";
import { academicCalendarsMigration } from "./0003-academic-calendars";
import { academicOrganizationsMigration } from "./0004-academic-organizations";
import { UlmsMigration } from "./migration.types";

export const ULMS_MIGRATIONS: readonly UlmsMigration[] = [
  tenantRegistryMigration,
  outboxEventsMigration,
  academicCalendarsMigration,
  academicOrganizationsMigration
];
