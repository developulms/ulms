import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { ActivityController } from "./activity.controller";
import { ActivityService } from "./activity.service";

@Module({
  imports: [MongoModule, TenantContextModule],
  controllers: [ActivityController],
  providers: [ActivityService]
})
export class ActivityModule {}
