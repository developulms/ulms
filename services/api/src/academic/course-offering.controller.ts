import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CourseOfferingService } from "./course-offering.service";
import {
  ArchiveAcademicCourseInput,
  CourseLifecycleInput,
  CourseOfferingLifecycleInput,
  CreateAcademicCourseInput,
  CreateCourseOfferingInput,
  UpdateAcademicCourseInput,
  UpdateCourseOfferingInput
} from "./course-offering.types";

@ApiTags("academic-courses")
@Controller("academic/courses")
export class AcademicCourseController {
  constructor(private readonly courses: CourseOfferingService) {}

  @Get()
  @RequireAccess({ permissions: ["academic.course.read"] })
  @ApiOperation({ summary: "List tenant academic courses" })
  list(@Query("status") status?: string, @Query("limit") limit?: string) {
    return this.courses.listCourses(status ?? "all", limit === undefined ? 100 : Number(limit));
  }

  @Post()
  @RequireAccess({ permissions: ["academic.course.create"] })
  @ApiOperation({ summary: "Create a draft academic course" })
  create(@Body() input: CreateAcademicCourseInput) {
    return this.courses.createCourse(input);
  }

  @Get(":courseId")
  @RequireAccess({ permissions: ["academic.course.read"] })
  @ApiOperation({ summary: "Read a tenant academic course" })
  getById(@Param("courseId") courseId: string) {
    return this.courses.getCourse(courseId);
  }

  @Patch(":courseId")
  @RequireAccess({ permissions: ["academic.course.update"] })
  @ApiOperation({ summary: "Update draft course metadata using optimistic concurrency" })
  update(@Param("courseId") courseId: string, @Body() input: UpdateAcademicCourseInput) {
    return this.courses.updateCourse(courseId, input);
  }

  @Post(":courseId/activate")
  @RequireAccess({ permissions: ["academic.course.activate"] })
  @ApiOperation({ summary: "Activate a validated draft academic course" })
  activate(@Param("courseId") courseId: string, @Body() input: CourseLifecycleInput) {
    return this.courses.activateCourse(courseId, input);
  }

  @Post(":courseId/archive")
  @RequireAccess({ permissions: ["academic.course.archive"] })
  @ApiOperation({ summary: "Archive an active course with a reason when no active offerings depend on it" })
  archive(@Param("courseId") courseId: string, @Body() input: ArchiveAcademicCourseInput) {
    return this.courses.archiveCourse(courseId, input);
  }
}

@ApiTags("academic-course-offerings")
@Controller("academic/course-offerings")
export class AcademicCourseOfferingController {
  constructor(private readonly offerings: CourseOfferingService) {}

  @Get()
  @RequireAccess({ permissions: ["academic.course-offering.read"] })
  @ApiOperation({ summary: "List tenant course offerings" })
  list(@Query("status") status?: string, @Query("limit") limit?: string) {
    return this.offerings.listOfferings(status ?? "all", limit === undefined ? 100 : Number(limit));
  }

  @Post()
  @RequireAccess({ permissions: ["academic.course-offering.create"] })
  @ApiOperation({ summary: "Create a draft offering for an active course and published academic term" })
  create(@Body() input: CreateCourseOfferingInput) {
    return this.offerings.createOffering(input);
  }

  @Get(":offeringId")
  @RequireAccess({ permissions: ["academic.course-offering.read"] })
  @ApiOperation({ summary: "Read a tenant course offering" })
  getById(@Param("offeringId") offeringId: string) {
    return this.offerings.getOffering(offeringId);
  }

  @Patch(":offeringId")
  @RequireAccess({ permissions: ["academic.course-offering.update"] })
  @ApiOperation({ summary: "Update a draft course offering using optimistic concurrency" })
  update(@Param("offeringId") offeringId: string, @Body() input: UpdateCourseOfferingInput) {
    return this.offerings.updateOffering(offeringId, input);
  }

  @Post(":offeringId/activate")
  @RequireAccess({ permissions: ["academic.course-offering.activate"] })
  @ApiOperation({ summary: "Activate a draft offering and enable Gradebook workflows" })
  activate(@Param("offeringId") offeringId: string, @Body() input: CourseOfferingLifecycleInput) {
    return this.offerings.activateOffering(offeringId, input);
  }

  @Post(":offeringId/close")
  @RequireAccess({ permissions: ["academic.course-offering.close"] })
  @ApiOperation({ summary: "Close an active offering and serialize against concurrent Gradebook writes" })
  close(@Param("offeringId") offeringId: string, @Body() input: CourseOfferingLifecycleInput) {
    return this.offerings.closeOffering(offeringId, input);
  }

  @Post(":offeringId/complete")
  @RequireAccess({ permissions: ["academic.course-offering.complete"] })
  @ApiOperation({ summary: "Complete a closed offering after its academic term is completed" })
  complete(@Param("offeringId") offeringId: string, @Body() input: CourseOfferingLifecycleInput) {
    return this.offerings.completeOffering(offeringId, input);
  }

  @Post(":offeringId/cancel")
  @RequireAccess({ permissions: ["academic.course-offering.cancel"] })
  @ApiOperation({ summary: "Cancel a draft offering and release its academic-term dependency" })
  cancel(@Param("offeringId") offeringId: string, @Body() input: CourseOfferingLifecycleInput) {
    return this.offerings.cancelOffering(offeringId, input);
  }
}
