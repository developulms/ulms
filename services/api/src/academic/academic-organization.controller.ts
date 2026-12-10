import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AcademicOrganizationService } from "./academic-organization.service";
import { ArchiveAcademicOrganizationInput, CreateAcademicOrganizationInput, ReparentAcademicOrganizationInput, RestoreAcademicOrganizationInput, UpdateAcademicOrganizationInput } from "./organization.types";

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

  @Patch(":organizationId")
  @RequireAccess({ permissions: ["academic.organization.update"] })
  @ApiOperation({ summary: "Update an active academic organization name using optimistic concurrency" })
  update(
    @Param("organizationId") organizationId: string,
    @Body() input: UpdateAcademicOrganizationInput
  ) {
    return this.organizations.update(organizationId, input);
  }


  @Patch(":organizationId/reparent")
  @RequireAccess({ permissions: ["academic.organization.reparent"] })
  @ApiOperation({ summary: "Move an active organization subtree with optimistic concurrency" })
  reparent(
    @Param("organizationId") organizationId: string,
    @Body() input: ReparentAcademicOrganizationInput
  ) {
    return this.organizations.reparent(organizationId, input);
  }

  @Patch(":organizationId/archive")
  @RequireAccess({ permissions: ["academic.organization.archive"] })
  @ApiOperation({ summary: "Archive an active leaf organization using optimistic concurrency" })
  archive(
    @Param("organizationId") organizationId: string,
    @Body() input: ArchiveAcademicOrganizationInput
  ) {
    return this.organizations.archive(organizationId, input);
  }


  @Patch(":organizationId/restore")
  @RequireAccess({ permissions: ["academic.organization.restore"] })
  @ApiOperation({ summary: "Restore an archived academic organization after its parent is active" })
  restore(
    @Param("organizationId") organizationId: string,
    @Body() input: RestoreAcademicOrganizationInput
  ) {
    return this.organizations.restore(organizationId, input);
  }

  @Get()
  @RequireAccess({ permissions: ["academic.organization.read"] })
  @ApiOperation({ summary: "List active or archived root organizations or children" })
  @ApiQuery({ name: "parentId", required: false, type: String })
  @ApiQuery({ name: "status", required: false, enum: ["active", "archived"] })
  listChildren(@Query("parentId") parentId?: string, @Query("status") status?: "active" | "archived") {
    return this.organizations.listChildren(parentId, status ?? "active");
  }

  @Get(":organizationId")
  @RequireAccess({ permissions: ["academic.organization.read"] })
  @ApiOperation({ summary: "Get an academic organization" })
  getById(@Param("organizationId") organizationId: string) {
    return this.organizations.getById(organizationId);
  }
}
