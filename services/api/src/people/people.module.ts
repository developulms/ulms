import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { StudentProfileController } from "./student-profile.controller";
import { StudentProfileService } from "./student-profile.service";
@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [StudentProfileController], providers: [StudentProfileService], exports: [StudentProfileService]
})
export class PeopleModule {}
