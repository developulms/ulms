import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AcademicCalendarController } from "./academic-calendar.controller";
import { AcademicCalendarService } from "./academic-calendar.service";
import { AcademicCalendarPolicyController } from "./policies/academic-calendar-policy.controller";
import { AcademicCalendarPolicyService } from "./policies/academic-calendar-policy.service";
import { AcademicTermDependencyService } from "./academic-term-dependency.service";
import { GradebookController } from "./gradebook.controller";
import { GradebookService } from "./gradebook.service";
import { InstitutionalResourceController } from "./institutional-resource.controller";
import { InstitutionalResourceService } from "./institutional-resource.service";
import { AcademicOrganizationController } from "./academic-organization.controller";
import { AcademicOrganizationService } from "./academic-organization.service";
import { AcademicCourseController, AcademicCourseOfferingController } from "./course-offering.controller";
import { CourseOfferingService } from "./course-offering.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [
    AcademicCalendarController,
    AcademicOrganizationController,
    AcademicCourseController,
    AcademicCourseOfferingController,
    AcademicCalendarPolicyController,
    GradebookController,
    InstitutionalResourceController
  ],
  providers: [
    AcademicCalendarService,
    AcademicOrganizationService,
    CourseOfferingService,
    AcademicCalendarPolicyService,
    AcademicTermDependencyService,
    GradebookService,
    InstitutionalResourceService
  ]
})
export class AcademicModule {}
