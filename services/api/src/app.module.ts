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
import { LearningModule } from "./learning/learning.module";
import { ActivityModule } from "./activity/activity.module";
import { AgentModule } from "./agent/agent.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { LibraryModule } from "./library/library.module";
import { AnalyticsModule } from "./analytics/analytics.module";
import { CrossDomainSearchModule } from "./search/search.module";
import { FinanceModule } from "./finance/finance.module";

@Module({
  imports: [MongoModule, AuthenticationModule, TenantContextModule, MigrationModule, OutboxModule, AcademicModule, AcademicOrganizationModule, AdmissionsModule, TenantDemoFixtureModule, PlatformAdminModule, LearningModule, ActivityModule, AgentModule, NotificationsModule, LibraryModule, AnalyticsModule, CrossDomainSearchModule, FinanceModule],
  controllers: [HealthController]
})
export class AppModule {}
