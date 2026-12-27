import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AcademicCalendarController } from "./academic-calendar.controller";
import { TimetableController } from "./timetable.controller";
import { TimetableService } from "./timetable.service";
import { AcademicCalendarService } from "./academic-calendar.service";
import { AcademicCalendarPolicyController } from "./policies/academic-calendar-policy.controller";
import { AcademicCalendarPolicyService } from "./policies/academic-calendar-policy.service";
import { AcademicTermDependencyService } from "./academic-term-dependency.service";
import { GradebookController } from "./gradebook.controller";
import { GradebookService } from "./gradebook.service";
import { InstitutionalResourceController } from "./institutional-resource.controller";
import { InstitutionalResourceService } from "./institutional-resource.service";
import { StudentEnrollmentController } from "./student-enrollment.controller";
import { AcademicCourseController, AcademicCourseOfferingController } from "./course-offering.controller";
import { CourseOfferingService } from "./course-offering.service";
import { AcademicCurriculumController } from "./curriculum.controller";
import { AcademicCurriculumService } from "./curriculum.service";
import { WordPressV1AcademicCourseController } from "../integrations/wordpress/v1-academic-course.controller";
import { WordPressV1AcademicCalendarController } from "../integrations/wordpress/v1-academic-calendar.controller";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [
    AcademicCalendarController,
    TimetableController,
    AcademicCourseController,
    AcademicCourseOfferingController,
    AcademicCurriculumController,
    AcademicCalendarPolicyController,
    GradebookController,
    InstitutionalResourceController,
    StudentEnrollmentController,
    WordPressV1AcademicCourseController,
    WordPressV1AcademicCalendarController,
  ],
  providers: [
    AcademicCalendarService,
    TimetableService,
    CourseOfferingService,
    AcademicCurriculumService,
    AcademicCalendarPolicyService,
    AcademicTermDependencyService,
    GradebookService,
    InstitutionalResourceService
  ],
  exports: [CourseOfferingService, AcademicCalendarService, AcademicCurriculumService, GradebookService, InstitutionalResourceService, TimetableService, AcademicTermDependencyService]
})
export class AcademicModule {}
