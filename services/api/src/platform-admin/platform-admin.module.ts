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

@Module({
  imports: [MongoModule],
  controllers: [
    PlatformAdminGrantInventoryController,
    PlatformAuditReadController,
    PlatformDemoDataInventoryController,
    PlatformDemoDataFixtureTemplateController
  ],
  providers: [
    PlatformAdminGrantInventoryRepository,
    PlatformAdminGrantInventoryService,
    PlatformAuditReadRepository,
    PlatformAuditReadService,
    PlatformDemoDatasetRepository,
    PlatformDemoDataInventoryService,
    PlatformDemoDataFixtureTemplateService
  ]
})
export class PlatformAdminModule {}
