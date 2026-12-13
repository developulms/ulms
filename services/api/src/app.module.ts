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
import { TenantDemoFixtureModule } from "./tenant-demo-fixtures/tenant-demo-fixture.module";
import { PlatformAdminModule } from "./platform-admin/platform-admin.module";

@Module({
  imports: [MongoModule, AuthenticationModule, TenantContextModule, MigrationModule, OutboxModule, AcademicModule, AcademicOrganizationModule, AdmissionsModule, TenantDemoFixtureModule, PlatformAdminModule],
  controllers: [HealthController]
})
export class AppModule {}
