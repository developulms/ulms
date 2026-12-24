import { Body, Controller, Get, Param, Put } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { StudentProfileCommand } from "./student-profile.types";
import { StudentProfileService } from "./student-profile.service";

@ApiTags("people-student-profiles")
@Controller("people/students")
export class StudentProfileController {
  constructor(private readonly profiles: StudentProfileService) {}
  @Get("me/profile")
  @RequireAccess({ permissions: ["people.student.profile.self.read"] })
  @ApiOperation({ summary: "Read the authenticated student's profile using the active tenant identity link" })
  getMine() { return this.profiles.getMine(); }
  @Get(":studentId/profile")
  @RequireAccess({ permissions: ["people.student.profile.read"] })
  @ApiOperation({ summary: "Read a tenant-scoped student profile" })
  getForStudent(@Param("studentId") studentId: string) { return this.profiles.getForStudent(studentId); }
  @Put("me/profile")
  @RequireAccess({ permissions: ["people.student.profile.self.manage"] })
  @ApiOperation({ summary: "Update the authenticated student's profile using the active tenant identity link" })
  updateMine(@Body() input: Omit<StudentProfileCommand, "studentId">) {
    return this.profiles.updateMine(input);
  }
  @Put(":studentId/profile")
  @RequireAccess({ permissions: ["people.student.profile.manage"] })
  @ApiOperation({ summary: "Create or optimistically update a tenant-scoped student profile" })
  update(@Param("studentId") studentId: string, @Body() input: Omit<StudentProfileCommand, "studentId">) {
    return this.profiles.updateForStudent(studentId, input);
  }
}
