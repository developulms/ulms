import { Module } from "@nestjs/common";
import { OutboxModule } from "../events/outbox.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { AcademicOrganizationController } from "./academic-organization.controller";
import { AcademicOrganizationService } from "./academic-organization.service";

@Module({
  imports: [TenantContextModule, OutboxModule],
  controllers: [AcademicOrganizationController],
  providers: [AcademicOrganizationService]
})
export class AcademicOrganizationModule {}
