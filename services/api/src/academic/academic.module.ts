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
import { AcademicCourseController, AcademicCourseOfferingController } from "./course-offering.controller";
import { CourseOfferingService } from "./course-offering.service";
import { ProgramCurriculumController } from "./program-curriculum.controller";
import { ProgramCurriculumService } from "./program-curriculum.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [
    AcademicCalendarController,
    AcademicCourseController,
    AcademicCourseOfferingController,
    AcademicCalendarPolicyController,
    GradebookController,
    InstitutionalResourceController,
    ProgramCurriculumController
  ],
  providers: [
    AcademicCalendarService,
    CourseOfferingService,
    AcademicCalendarPolicyService,
    AcademicTermDependencyService,
    GradebookService,
    InstitutionalResourceService,
    ProgramCurriculumService
  ]
})
export class AcademicModule {}
