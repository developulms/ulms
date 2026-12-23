import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { StudentProfileController } from "./student-profile.controller";
import { StudentProfileService } from "./student-profile.service";
import { StaffProfileController } from "./staff-profile.controller";
import { StaffProfileService } from "./staff-profile.service";
@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [StudentProfileController, StaffProfileController], providers: [StudentProfileService, StaffProfileService], exports: [StudentProfileService, StaffProfileService]
})
export class PeopleModule {}
