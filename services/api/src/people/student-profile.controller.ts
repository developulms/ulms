import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { SaveStudentProfileInput } from "./student-profile.types";
import { StudentProfileService } from "./student-profile.service";

@ApiTags("people-student-profiles")
@Controller("people/students")
export class StudentProfileController {
  constructor(private readonly profiles: StudentProfileService) {}

  @Get(":studentId/profile")
  @RequireAccess({ permissions: ["people.student-profile.read"] })
  @ApiOperation({ summary: "Read a student profile within the authenticated institution" })
  get(@Param("studentId") studentId: string) {
    return this.profiles.get(studentId);
  }

  @Post(":studentId/profile")
  @RequireAccess({ permissions: ["people.student-profile.write"] })
  @ApiOperation({ summary: "Create or update a student profile with idempotency and optimistic concurrency" })
  save(@Param("studentId") studentId: string, @Body() input: SaveStudentProfileInput) {
    return this.profiles.save(studentId, input);
  }
}
