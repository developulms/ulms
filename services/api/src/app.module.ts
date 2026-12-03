import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { MongoModule } from "./database/mongo.module";
import { TenantContextModule } from "./tenancy/tenant-context.module";
import { AuthenticationModule } from "./authentication/authentication.module";
import { MigrationModule } from "./database/migrations/migration.module";

@Module({
  imports: [MongoModule, AuthenticationModule, TenantContextModule, MigrationModule],
  controllers: [HealthController]
})
export class AppModule {}
