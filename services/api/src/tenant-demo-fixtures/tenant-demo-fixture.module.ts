import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { TenantDemoFixtureController } from "./tenant-demo-fixture.controller";
import { TenantDemoFixtureService } from "./tenant-demo-fixture.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [TenantDemoFixtureController],
  providers: [TenantDemoFixtureService]
})
export class TenantDemoFixtureModule {}
