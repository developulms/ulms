import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CreateLearningActivityInput } from "./learning-activity.types";
import { LearningActivityService } from "./learning-activity.service";

@ApiTags("learning-activities")
@Controller("learning/activities")
export class LearningActivityController {
  constructor(private readonly activities: LearningActivityService) {}
  @Get()
  @RequireAccess({ permissions: ["learning.activity.read"] })
  @ApiOperation({ summary: "List bounded course activities for an active offering" })
  list(@Query("courseOfferingId") id: string) { return this.activities.list(id); }
  @Get("me")
  @RequireAccess({ permissions: ["learning.activity.self.read"] })
  @ApiOperation({ summary: "List currently available activities and completion states for the authenticated learner" })
  listMine() { return this.activities.listMine(); }
  @Post()
  @RequireAccess({ permissions: ["learning.activity.manage"] })
  @ApiOperation({ summary: "Create a draft course activity" })
  create(@Body() input: CreateLearningActivityInput) { return this.activities.create(input); }
  @Post(":activityId/publish")
  @RequireAccess({ permissions: ["learning.activity.manage"] })
  @ApiOperation({ summary: "Publish a draft course activity" })
  publish(@Param("activityId") id: string) { return this.activities.publish(id); }
  @Post(":activityId/archive")
  @RequireAccess({ permissions: ["learning.activity.manage"] })
  @ApiOperation({ summary: "Archive a course activity" })
  archive(@Param("activityId") id: string) { return this.activities.archive(id); }
  @Post(":activityId/complete")
  @RequireAccess({ permissions: ["learning.activity.self.complete"] })
  @ApiOperation({ summary: "Acknowledge completion of an available learner activity" })
  complete(@Param("activityId") id: string) { return this.activities.complete(id); }
}
