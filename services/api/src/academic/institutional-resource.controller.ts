import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CreateInstitutionalResourceInput, InstitutionalResourceService } from "./institutional-resource.service";

@ApiTags("academic-institutional-resources")
@Controller("academic/resources")
export class InstitutionalResourceController {
  constructor(private readonly resources: InstitutionalResourceService) {}

  @Get()
  @RequireAccess({ permissions: ["academic.resource.read"] })
  @ApiOperation({ summary: "List tenant-scoped institutional resource registrations without identity details" })
  @ApiQuery({ name: "resourceType", required: false, type: String })
  @ApiQuery({ name: "status", required: false, enum: ["active", "archived", "all"] })
  @ApiQuery({ name: "parentResourceType", required: false, type: String })
  @ApiQuery({ name: "parentResourceId", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  list(
    @Query("resourceType") resourceType?: string,
    @Query("status") status?: string,
    @Query("parentResourceType") parentResourceType?: string,
    @Query("parentResourceId") parentResourceId?: string,
    @Query("limit") limit?: string
  ) {
    return this.resources.list({ resourceType, status, parentResourceType, parentResourceId, limit });
  }

  @Post()
  @RequireAccess({ permissions: ["academic.resource.create"] })
  @ApiOperation({ summary: "Register an existing institutional resource in the active tenant registry" })
  create(@Body() input: CreateInstitutionalResourceInput) {
    return this.resources.create(input);
  }

  @Post(":resourceType/:resourceId/archive")
  @RequireAccess({ permissions: ["academic.resource.archive"] })
  @ApiOperation({ summary: "Archive a leaf resource after checking active child resources" })
  archive(
    @Param("resourceType") resourceType: string,
    @Param("resourceId") resourceId: string,
    @Body() input?: { reason?: string; expectedUpdatedAt?: string }
  ) {
    return this.resources.archive(resourceType, resourceId, input);
  }
}
