import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { StaffProfileService } from "./staff-profile.service";

@ApiTags("people-staff-profiles")
@Controller("people/staff")
export class StaffProfileController {
  constructor(private readonly profiles: StaffProfileService) {}
  @Post("profiles")
  @RequireAccess({ permissions: ["people.staff.profile.manage"] })
  @ApiOperation({ summary: "Create a tenant-scoped staff profile proposal" })
  createProposal(@Body() input: unknown) { return this.profiles.createProposal(input); }

  @Get("profiles/:profileReference")
  @RequireAccess({ permissions: ["people.staff.profile.read"] })
  @ApiOperation({ summary: "Read a tenant-scoped staff profile" })
  get(@Param("profileReference") profileReference: string) { return this.profiles.get(profileReference); }

  @Post("profiles/:profileReference/approve")
  @RequireAccess({ permissions: ["people.staff.profile.approve"] })
  @ApiOperation({ summary: "Independently approve a staff profile proposal" })
  approve(@Param("profileReference") profileReference: string, @Body() input: unknown) {
    return this.profiles.approve(profileReference, input);
  }
}
