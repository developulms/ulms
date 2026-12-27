import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { MacDeploymentOperationService } from "./mac-deployment-operation.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  providers: [MacDeploymentOperationService],
  exports: [MacDeploymentOperationService]
})
export class MacDeploymentOperationModule {}
