import { Module } from "@nestjs/common";
import { AcademicModule } from "../academic/academic.module";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { StudentProfileController } from "./student-profile.controller";
import { StudentProfileService } from "./student-profile.service";
import { StaffProfileRecordController } from "./staff-profile-record.controller";
import { StaffProfileRecordService } from "./staff-profile-record.service";
import { WordPressV1StudentController } from "../integrations/wordpress/v1-student.controller";
@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule, AcademicModule],
  controllers: [StudentProfileController, StaffProfileRecordController, WordPressV1StudentController], providers: [StudentProfileService, StaffProfileRecordService], exports: [StudentProfileService, StaffProfileRecordService]
})
export class PeopleModule {}
