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
import { StudentProfileModule } from "./people/student-profile.module";
import { AnnouncementsModule } from "./announcements/announcements.module";

@Module({
  imports: [MongoModule, AuthenticationModule, TenantContextModule, MigrationModule, OutboxModule, AcademicModule, AcademicOrganizationModule, AdmissionsModule, TenantDemoFixtureModule, PlatformAdminModule, LearningModule, ActivityModule, AgentModule, NotificationsModule, AnnouncementsModule],
  controllers: [HealthController]
})
export class AppModule {}
