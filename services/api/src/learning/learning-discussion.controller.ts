import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import {
  CreateLearningDiscussionPostInput, CreateLearningDiscussionThreadInput,
  ModerateLearningDiscussionPostInput, UpdateLearningDiscussionThreadInput
} from "./learning-discussion.types";
import { LearningDiscussionService } from "./learning-discussion.service";

@ApiTags("learning-discussions")
@Controller("learning/discussions")
export class LearningDiscussionController {
  constructor(private readonly discussions: LearningDiscussionService) {}

  @Get()
  @RequireAccess({ permissions: ["learning.discussion.read"] })
  @ApiOperation({ summary: "List active course discussion threads" })
  list(@Query("courseOfferingId") courseOfferingId: string, @Query("limit") limit?: string) {
    return this.discussions.listThreads(courseOfferingId, limit);
  }

  @Post()
  @RequireAccess({ permissions: ["learning.discussion.create"] })
  @ApiOperation({ summary: "Create a discussion thread for an active course offering" })
  create(@Body() input: CreateLearningDiscussionThreadInput) { return this.discussions.createThread(input); }

  @Get(":threadId/posts")
  @RequireAccess({ permissions: ["learning.discussion.read"] })
  @ApiOperation({ summary: "List visible posts in a course discussion thread" })
  listPosts(@Param("threadId") id: string, @Query("limit") limit?: string) {
    return this.discussions.listPosts(id, limit);
  }

  @Post(":threadId/posts")
  @RequireAccess({ permissions: ["learning.discussion.post"] })
  @ApiOperation({ summary: "Post a reply to an open course discussion thread" })
  createPost(@Param("threadId") id: string, @Body() input: CreateLearningDiscussionPostInput) {
    return this.discussions.createPost(id, input);
  }

  @Patch("posts/:postId/moderation")
  @RequireAccess({ permissions: ["learning.discussion.moderate"] })
  @ApiOperation({ summary: "Hide or restore a discussion post with an MFA-protected moderation reason" })
  moderatePost(@Param("postId") id: string, @Body() input: ModerateLearningDiscussionPostInput) {
    return this.discussions.moderatePost(id, input);
  }

  @Patch(":threadId")
  @RequireAccess({ permissions: ["learning.discussion.moderate"] })
  @ApiOperation({ summary: "Lock or archive a discussion thread with an MFA-protected optimistic update" })
  updateThread(@Param("threadId") id: string, @Body() input: UpdateLearningDiscussionThreadInput) {
    return this.discussions.updateThread(id, input);
  }
}
