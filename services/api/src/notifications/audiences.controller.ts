import { Body, Controller, Get, Param, Put } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { NoticeAudiencesService } from "./audiences.service";
import { SetNoticeAudienceInput } from "./audiences.types";

@ApiTags("communications-audiences")
@Controller("communications/notices/:noticeId/audience")
export class NoticeAudiencesController {
  constructor(private readonly audiences: NoticeAudiencesService) {}

  @Get()
  @RequireAccess({ permissions: ["communications.audience.read"] })
  @ApiOperation({ summary: "Read a tenant-scoped notice audience policy" })
  get(@Param("noticeId") noticeId: string) {
    return this.audiences.get(noticeId);
  }

  @Put()
  @RequireAccess({ permissions: ["communications.audience.manage"] })
  @ApiOperation({ summary: "Create or replace audience targeting on a draft notice" })
  set(@Param("noticeId") noticeId: string, @Body() input: SetNoticeAudienceInput) {
    return this.audiences.set(noticeId, input);
  }
}
