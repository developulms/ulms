import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AudiencesService } from "./audiences.service";
import { CreateAudienceSegmentInput } from "./audiences.types";

@ApiTags("communications-audiences")
@Controller("communications/audiences")
export class AudiencesController {
  constructor(private readonly audiences: AudiencesService) {}

  @Post("segments")
  @RequireAccess({ permissions: ["communications.audience.manage"] })
  @ApiOperation({ summary: "Create a tenant-scoped role-based audience segment" })
  create(@Body() input: CreateAudienceSegmentInput) {
    return this.audiences.create(input);
  }

  @Get("segments")
  @RequireAccess({ permissions: ["communications.audience.read"] })
  @ApiOperation({ summary: "List active tenant-scoped audience segments" })
  list() {
    return this.audiences.list();
  }

  @Get("segments/:segmentId/preview")
  @RequireAccess({ permissions: ["communications.audience.preview"] })
  @ApiOperation({ summary: "Preview the estimated active membership count for an audience segment" })
  preview(@Param("segmentId") id: string) {
    return this.audiences.preview(id);
  }
}
