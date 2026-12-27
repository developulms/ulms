import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AdmissionsController } from "./admissions.controller";
import { AdmissionsService } from "./admissions.service";
import { WordPressV1AdmissionsController } from "../integrations/wordpress/v1-admissions.controller";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [AdmissionsController,
    WordPressV1AdmissionsController,],
  providers: [AdmissionsService],
  exports: [AdmissionsService]
})
export class AdmissionsModule {}
