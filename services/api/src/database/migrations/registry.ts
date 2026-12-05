import { tenantRegistryMigration } from "./0001-tenant-registry";
import { outboxEventsMigration } from "./0002-transactional-outbox";
import { academicCalendarsMigration } from "./0003-academic-calendars";
import { academicOrganizationsMigration } from "./0004-academic-organizations";
import { hardenOutboxValidatorMigration } from "./0005-outbox-validator";
import { tenantMembershipsMigration } from "./0006-tenant-memberships";
import { systemWorkerSecurityMigration } from "./0007-system-worker-security";
import { tokenRevocationsMigration } from "./0008-oidc-token-revocations";
import { subjectRevocationsMigration } from "./0009-oidc-subject-revocations";
import { UlmsMigration } from "./migration.types";

export const ULMS_MIGRATIONS: readonly UlmsMigration[] = [
  tenantRegistryMigration,
  outboxEventsMigration,
  academicCalendarsMigration,
  academicOrganizationsMigration,
  hardenOutboxValidatorMigration,
  tenantMembershipsMigration,
  systemWorkerSecurityMigration,
  tokenRevocationsMigration,
  subjectRevocationsMigration
];
