import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { TenantDemoFixtureController } from "./tenant-demo-fixture.controller";
import { TenantDemoFixtureService } from "./tenant-demo-fixture.service";
import { PlatformDemoDatasetRepository } from "../platform-admin/platform-demo-dataset.repository";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [TenantDemoFixtureController],
  providers: [TenantDemoFixtureService, PlatformDemoDatasetRepository]
})
export class TenantDemoFixtureModule {}
