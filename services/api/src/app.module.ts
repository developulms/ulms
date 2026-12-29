import { Module } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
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
import { AttendanceModule } from "./learning/attendance.module";
import { ActivityModule } from "./activity/activity.module";
import { AgentModule } from "./agent/agent.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { HttpTelemetryInterceptor } from "./observability/http-telemetry";
import { LibraryModule } from "./library/library.module";
import { PeopleModule } from "./people/people.module";
import { AnnouncementsModule } from "./announcements/announcements.module";
import { MacDeploymentOperationModule } from "./mac/mac-deployment-operation.module";
import { FinanceModule } from "./finance/finance.module";

@Module({
  imports: [MongoModule, AuthenticationModule, TenantContextModule, MigrationModule, OutboxModule, AcademicModule, AcademicOrganizationModule, AdmissionsModule, TenantDemoFixtureModule, PlatformAdminModule, LearningModule, AttendanceModule, ActivityModule, AgentModule, NotificationsModule, LibraryModule, PeopleModule, AnnouncementsModule, MacDeploymentOperationModule, FinanceModule],
  controllers: [HealthController],
  providers: [{ provide: APP_INTERCEPTOR, useClass: HttpTelemetryInterceptor }]
})
export class AppModule {}
