import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AnnouncementsService } from "./announcements.service";
import { CreateAnnouncementInput } from "./announcements.types";

@ApiTags("announcements")
@Controller("announcements")
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}
  @Get()
  @RequireAccess({ permissions: ["communications.announcement.manage"] })
  @ApiOperation({ summary: "List tenant-scoped announcements with bounded pagination and optional lifecycle filter" })
  list(@Query("status") status?: string, @Query("limit") limit?: string, @Query("offset") offset?: string) {
    return this.announcements.list(status, limit, offset);
  }

  @Get("public")
  @RequireAccess({ permissions: ["communications.announcement.public.read"] })
  @ApiOperation({ summary: "List published, tenant-wide public announcements for institutional website integrations" })
  listPublic(@Query("limit") limit?: string, @Query("offset") offset?: string) {
    return this.announcements.listPublic(limit, offset);
  }

  @Get("public/:id")
  @RequireAccess({ permissions: ["communications.announcement.public.read"] })
  @ApiOperation({ summary: "Read one published, tenant-wide public announcement for institutional website integrations" })
  getPublic(@Param("id") id: string) {
    return this.announcements.getPublic(id);
  }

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
