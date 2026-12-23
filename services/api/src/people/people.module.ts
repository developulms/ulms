import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { StudentProfileController } from "./student-profile.controller";
import { StudentProfileService } from "./student-profile.service";
import { StaffProfileRecordController } from "./staff-profile-record.controller";
import { StaffProfileRecordService } from "./staff-profile-record.service";
@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [StudentProfileController, StaffProfileRecordController], providers: [StudentProfileService, StaffProfileRecordService], exports: [StudentProfileService, StaffProfileRecordService]
})
export class PeopleModule {}
