import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CreateLearningContentInput, UpdateLearningContentInput } from "./learning-content.types";
import { LearningContentService } from "./learning-content.service";

@ApiTags("learning-content")
@Controller("learning/content")
export class LearningContentController {
  constructor(private readonly content: LearningContentService) {}

  @Get()
  @RequireAccess({ permissions: ["learning.content.read"] })
  @ApiOperation({ summary: "List bounded tenant learning content for a course offering" })
  list(@Query("courseOfferingId") courseOfferingId: string) { return this.content.list(courseOfferingId); }

  @Get(":contentId/versions")
  @RequireAccess({ permissions: ["learning.content.read"] })
  @ApiOperation({ summary: "List immutable published and draft learning content versions" })
  versions(@Param("contentId") contentId: string) { return this.content.versions(contentId); }

  @Post()
  @RequireAccess({ permissions: ["learning.content.manage"] })
  @ApiOperation({ summary: "Create a draft versioned learning content item" })
  create(@Body() input: CreateLearningContentInput) { return this.content.create(input); }

  @Post(":contentId/versions")
  @RequireAccess({ permissions: ["learning.content.manage"] })
  @ApiOperation({ summary: "Create a new immutable draft revision of learning content" })
  revise(@Param("contentId") contentId: string, @Body() input: UpdateLearningContentInput) {
    return this.content.revise(contentId, input);
  }

  @Post(":contentId/publish")
  @RequireAccess({ permissions: ["learning.content.publish"] })
  @ApiOperation({ summary: "Publish the latest draft learning content version" })
  publish(@Param("contentId") contentId: string) { return this.content.publish(contentId); }

  @Post(":contentId/archive")
  @RequireAccess({ permissions: ["learning.content.manage"] })
  @ApiOperation({ summary: "Archive a learning content item without deleting its version history" })
  archive(@Param("contentId") contentId: string) { return this.content.archive(contentId); }
}
