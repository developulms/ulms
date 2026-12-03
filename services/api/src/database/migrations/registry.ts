import { tenantRegistryMigration } from "./0001-tenant-registry";
import { UlmsMigration } from "./migration.types";

export const ULMS_MIGRATIONS: readonly UlmsMigration[] = [
  tenantRegistryMigration
];
