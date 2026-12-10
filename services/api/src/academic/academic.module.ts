import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AcademicCalendarController } from "./academic-calendar.controller";
import { AcademicCalendarService } from "./academic-calendar.service";
import { AcademicCalendarPolicyController } from "./policies/academic-calendar-policy.controller";
import { AcademicCalendarPolicyService } from "./policies/academic-calendar-policy.service";
import { AcademicTermDependencyService } from "./academic-term-dependency.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [AcademicCalendarController, AcademicCalendarPolicyController],
  providers: [AcademicCalendarService, AcademicCalendarPolicyService, AcademicTermDependencyService]
})
export class AcademicModule {}
