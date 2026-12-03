import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AcademicOrganizationService } from "./academic-organization.service";
import { CreateAcademicOrganizationInput } from "./organization.types";

@ApiTags("academic-organizations")
@Controller("academic/organizations")
export class AcademicOrganizationController {
  constructor(private readonly organizations: AcademicOrganizationService) {}

  @Post()
  @RequireAccess({ permissions: ["academic.organization.create"] })
  @ApiOperation({ summary: "Create a campus, faculty, school or department" })
  create(@Body() input: CreateAcademicOrganizationInput) {
    return this.organizations.create(input);
  }

  @Get()
  @RequireAccess({ permissions: ["academic.organization.read"] })
  @ApiOperation({ summary: "List active root organizations or children" })
  listChildren(@Query("parentId") parentId?: string) {
    return this.organizations.listChildren(parentId);
  }

  @Get(":organizationId")
  @RequireAccess({ permissions: ["academic.organization.read"] })
  @ApiOperation({ summary: "Get an academic organization" })
  getById(@Param("organizationId") organizationId: string) {
    return this.organizations.getById(organizationId);
  }
}
