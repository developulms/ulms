import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { OutboxModule } from "../events/outbox.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { AcademicOrganizationController } from "./academic-organization.controller";
import { AcademicOrganizationService } from "./academic-organization.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [AcademicOrganizationController],
  providers: [AcademicOrganizationService],
  exports: [AcademicOrganizationService]
})
export class AcademicOrganizationModule {}
