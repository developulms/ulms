import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { PlatformAdminGrantInventoryController } from "./platform-admin-grant-inventory.controller";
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

@Module({
  imports: [MongoModule],
  controllers: [
    PlatformAdminGrantInventoryController,
    PlatformAuditReadController,
    PlatformDemoDataInventoryController,
    PlatformDemoDataFixtureTemplateController,
    PlatformDemoDataApprovalController,
    MadOverviewController
  ],
  providers: [
    PlatformAdminGrantInventoryRepository,
    PlatformAdminGrantInventoryService,
    PlatformAuditReadRepository,
    PlatformAuditReadService,
    PlatformDemoDatasetRepository,
    PlatformDemoDataInventoryService,
    PlatformDemoDataFixtureTemplateService,
    PlatformDemoDataApprovalService,
    PlatformDemoDataApprovalRepository,
    MadOverviewRepository,
    MadOverviewService
  ]
})
export class PlatformAdminModule {}
