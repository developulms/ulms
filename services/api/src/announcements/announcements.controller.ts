import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AnnouncementsService } from "./announcements.service";
import { CreateAnnouncementInput } from "./announcements.types";

@ApiTags("announcements")
@Controller("announcements")
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}
  @Post()
  @RequireAccess({ permissions: ["communications.announcement.manage"] })
  @ApiOperation({ summary: "Create a tenant-scoped announcement draft or scheduled publication" })
  create(@Body() input: CreateAnnouncementInput) { return this.announcements.create(input); }
  @Post(":id/publish")
  @RequireAccess({ permissions: ["communications.announcement.publish"] })
  @ApiOperation({ summary: "Publish a draft or scheduled tenant announcement using optimistic concurrency" })
  publish(@Param("id") id: string, @Body() body: { expectedVersion: number }) {
    return this.announcements.transition(id, "publish", body?.expectedVersion);
  }
  @Post(":id/withdraw")
  @RequireAccess({ permissions: ["communications.announcement.publish"] })
  @ApiOperation({ summary: "Withdraw a published tenant announcement using optimistic concurrency" })
  withdraw(@Param("id") id: string, @Body() body: { expectedVersion: number }) {
    return this.announcements.transition(id, "withdraw", body?.expectedVersion);
  }
}
