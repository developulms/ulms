import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../../authorization/require-access.decorator";
import { AnnouncementsService } from "../../announcements/announcements.service";

/** Stable, read-only WordPress publication surface. No internal audience or lifecycle metadata is exposed. */
@ApiTags("wordpress-v1-communications")
@Controller("v1/communications/announcements")
export class WordPressV1AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  @RequireAccess({ permissions: ["communications.announcement.public.read"] })
  @ApiOperation({ summary: "List published, tenant-wide public announcements for an authorized WordPress integration (API v1)" })
  list(@Query("limit") limit?: string, @Query("offset") offset?: string) {
    return this.announcements.listPublic(limit, offset);
  }

  @Get(":id")
  @RequireAccess({ permissions: ["communications.announcement.public.read"] })
  @ApiOperation({ summary: "Read one published, tenant-wide public announcement for an authorized WordPress integration (API v1)" })
  get(@Param("id") id: string) {
    return this.announcements.getPublic(id);
  }
}
