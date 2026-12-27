import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { PlatformAdminGrantInventoryController } from "./platform-admin-grant-inventory.controller";
import { PlatformMacAccessController } from "./platform-mac-access.controller";
import { PlatformMacAccessService } from "./platform-mac-access.service";
import { PlatformHostingProviderController } from "./platform-hosting-provider.controller";
import { PlatformHostingProviderRepository } from "./platform-hosting-provider.repository";
import { PlatformHostingProviderService } from "./platform-hosting-provider.service";
import { PlatformAuthorizationPolicyController } from "./platform-authorization-policy.controller";
import { PlatformAuthorizationPolicyRepository } from "./platform-authorization-policy.repository";
import { PlatformAuthorizationPolicyService } from "./platform-authorization-policy.service";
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
import { TenantLifecycleController } from "../tenancy/tenant-lifecycle.controller";
import { TenantLifecycleService } from "../tenancy/tenant-lifecycle.service";
import { TenantRegistryLifecycleRepository } from "./tenant-registry-lifecycle.repository";

@Module({
  imports: [MongoModule],
  controllers: [
    PlatformAdminGrantInventoryController,
    PlatformMacAccessController,
    PlatformHostingProviderController,
    PlatformAuthorizationPolicyController,
    PlatformAuditReadController,
    PlatformDemoDataInventoryController,
    PlatformDemoDataFixtureTemplateController,
    PlatformDemoDataApprovalController,
    MadOverviewController,
    TenantLifecycleController
  ],
  providers: [
    PlatformAdminGrantInventoryRepository,
    PlatformAdminGrantInventoryService,
    PlatformMacAccessService,
    PlatformHostingProviderRepository,
    PlatformHostingProviderService,
    PlatformAuthorizationPolicyRepository,
    PlatformAuthorizationPolicyService,
    PlatformAuditReadRepository,
    PlatformAuditReadService,
    PlatformDemoDatasetRepository,
    PlatformDemoDataInventoryService,
    PlatformDemoDataFixtureTemplateService,
    PlatformDemoDataApprovalService,
    PlatformDemoDataApprovalRepository,
    MadOverviewRepository,
    MadOverviewService,
    TenantLifecycleService,
    TenantRegistryLifecycleRepository
  ]
})
export class PlatformAdminModule {}
