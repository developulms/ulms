import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { MongoModule } from "./database/mongo.module";
import { TenantContextModule } from "./tenancy/tenant-context.module";
import { AuthenticationModule } from "./authentication/authentication.module";
import { MigrationModule } from "./database/migrations/migration.module";
import { OutboxModule } from "./events/outbox.module";
import { AcademicModule } from "./academic/academic.module";
import { AcademicOrganizationModule } from "./academic/academic-organization.module";
import { AdmissionsModule } from "./admissions/admissions.module";

@Module({
  imports: [MongoModule, AuthenticationModule, TenantContextModule, MigrationModule, OutboxModule, AcademicModule, AcademicOrganizationModule, AdmissionsModule],
  controllers: [HealthController]
})
export class AppModule {}
