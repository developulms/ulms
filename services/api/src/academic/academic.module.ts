import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AcademicCalendarController } from "./academic-calendar.controller";
import { AcademicCalendarService } from "./academic-calendar.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [AcademicCalendarController],
  providers: [AcademicCalendarService]
})
export class AcademicModule {}
