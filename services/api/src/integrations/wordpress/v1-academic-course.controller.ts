import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../../authorization/require-access.decorator";
import { CourseOfferingService } from "../../academic/course-offering.service";

/** Stable, read-only WordPress integration surface. Tenant and permission checks remain mandatory. */
@ApiTags("wordpress-v1-academic")
@Controller("v1/academic/courses")
export class WordPressV1AcademicCourseController {
  constructor(private readonly courses: CourseOfferingService) {}

  @Get()
  @RequireAccess({ permissions: ["academic.course.read"] })
  @ApiOperation({ summary: "List tenant academic courses for authorized WordPress integrations (API v1)" })
  list(@Query("status") status?: string, @Query("limit") limit?: string) {
    return this.courses.listCourses(status ?? "active", limit === undefined ? 100 : Number(limit));
  }
}
