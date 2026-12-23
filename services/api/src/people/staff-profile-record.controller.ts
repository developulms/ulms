import { Body, Controller, Get, Param, Put } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { StaffProfileRecordService } from "./staff-profile-record.service";
@ApiTags("people-staff-profiles")
@Controller("people/staff")
export class StaffProfileRecordController {
  constructor(private readonly profiles: StaffProfileRecordService) {}
  @Get(":staffId/profile")
  @RequireAccess({ permissions: ["people.staff.profile.read"] })
  @ApiOperation({ summary: "Read a tenant-scoped staff profile" })
  get(@Param("staffId") staffId: string) { return this.profiles.get(staffId); }
  @Put(":staffId/profile")
  @RequireAccess({ permissions: ["people.staff.profile.manage"] })
  @ApiOperation({ summary: "Create or optimistically update a tenant-scoped staff profile" })
  update(@Param("staffId") staffId: string, @Body() input: unknown) { return this.profiles.update(staffId, input); }
}
