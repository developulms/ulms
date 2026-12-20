import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { PlatformAdminGrantInventoryController } from "./platform-admin-grant-inventory.controller";
import { PlatformMacAccessController } from "./platform-mac-access.controller";
import { PlatformMacAccessService } from "./platform-mac-access.service";
import { PlatformAdminGrantInventoryRepository } from "./platform-admin-grant-inventory.repository";
import { PlatformAdminGrantInventoryService } from "./platform-admin-grant-inventory.service";
import { PlatformAuditReadController } from "./platform-audit-read.controller";
import { PlatformAuditReadRepository } from "./platform-audit-read.repository";
import { PlatformAuditReadService } from "./platform-audit-read.service";
import { PlatformDemoDataInventoryController } from "./platform-demo-data-inventory.controller";
import { PlatformDemoDataInventoryService } from "./platform-demo-data-inventory.service";
import { PlatformDemoDatasetRepository } from "./platform-demo-dataset.repository";
import { PlatformDemoDataFixtureTemplateController } from "./platform-demo-data-fixture-template.controller";
import { PlatformDemoDataFixtureTemplateService } from "./platform-demo-data-fixture-template.service";
import { PlatformDemoDataApprovalController } from "./platform-demo-data-approval.controller";
import { PlatformDemoDataApprovalService } from "./platform-demo-data-approval.service";
import { PlatformDemoDataApprovalRepository } from "./platform-demo-data-approval.repository";
import { MadOverviewController } from "./mad-overview.controller";
import { MadOverviewRepository } from "./mad-overview.repository";
import { MadOverviewService } from "./mad-overview.service";
import { PlatformTenantLifecycleController } from "./platform-tenant-lifecycle.controller";
import { PlatformTenantLifecycleService } from "./platform-tenant-lifecycle.service";
import { PlatformConfigurationRegistryController } from "./platform-configuration-registry.controller";
import { PlatformConfigurationRegistryService } from "./platform-configuration-registry.service";
import { PlatformConfigurationRepository } from "./platform-configuration.repository";
import { PlatformTenantLifecycleRepository } from "./platform-tenant-lifecycle.repository";
import { PlatformRegionalSettingsController } from "./platform-regional-settings.controller";
import { PlatformRegionalSettingsService } from "./platform-regional-settings.service";
import { PlatformFeatureFlagController } from "./platform-feature-flag.controller";
import { PlatformFeatureFlagService } from "./platform-feature-flag.service";
import { PlatformSecretReferenceController } from "./platform-secret-reference.controller";
import { PlatformSecretReferenceService } from "./platform-secret-reference.service";

@Module({
  imports: [MongoModule],
  controllers: [
    PlatformAdminGrantInventoryController,
    PlatformMacAccessController,
    PlatformAuditReadController,
    PlatformDemoDataInventoryController,
    PlatformDemoDataFixtureTemplateController,
    PlatformDemoDataApprovalController,
    MadOverviewController,
    PlatformTenantLifecycleController,
    PlatformConfigurationRegistryController,
    PlatformRegionalSettingsController,
    PlatformFeatureFlagController,
    PlatformSecretReferenceController
  ],
  providers: [
    PlatformAdminGrantInventoryRepository,
    PlatformAdminGrantInventoryService,
    PlatformMacAccessService,
    PlatformAuditReadRepository,
    PlatformAuditReadService,
    PlatformDemoDatasetRepository,
    PlatformDemoDataInventoryService,
    PlatformDemoDataFixtureTemplateService,
    PlatformDemoDataApprovalService,
    PlatformDemoDataApprovalRepository,
    MadOverviewRepository,
    MadOverviewService,
    PlatformTenantLifecycleService,
    PlatformTenantLifecycleRepository,
    PlatformConfigurationRegistryService,
    PlatformConfigurationRepository,
    PlatformRegionalSettingsService,
    PlatformFeatureFlagService,
    PlatformSecretReferenceService
  ]
})
export class PlatformAdminModule {}
