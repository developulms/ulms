import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { NoticesService } from "./notices.service";
import { CreateNoticeInput, NoticeConcurrencyInput, ScheduleNoticeInput, UpdateNoticeInput } from "./notices.types";

@ApiTags("communications-notices")
@Controller("communications/notices")
export class NoticesController {
  constructor(private readonly notices: NoticesService) {}

  @Post()
  @RequireAccess({ permissions: ["communications.notice.create"] })
  @ApiOperation({ summary: "Create a tenant-scoped draft notice" })
  create(@Body() input: CreateNoticeInput) { return this.notices.create(input); }

  @Get()
  @RequireAccess({ permissions: ["communications.notice.read"] })
  @ApiOperation({ summary: "List tenant-scoped notices with bounded status filtering" })
  list(@Query("status") status?: string, @Query("limit") limit?: string) { return this.notices.list(status, limit); }

  @Patch(":noticeId")
  @RequireAccess({ permissions: ["communications.notice.update"] })
  @ApiOperation({ summary: "Edit a draft notice using optimistic concurrency" })
  update(@Param("noticeId") id: string, @Body() input: UpdateNoticeInput) { return this.notices.update(id, input); }

  @Post(":noticeId/schedule")
  @RequireAccess({ permissions: ["communications.notice.schedule"] })
  @ApiOperation({ summary: "Schedule a draft notice for a future publication time" })
  schedule(@Param("noticeId") id: string, @Body() input: ScheduleNoticeInput) { return this.notices.schedule(id, input); }

  @Post(":noticeId/publish")
  @RequireAccess({ permissions: ["communications.notice.publish"] })
  @ApiOperation({ summary: "Publish a draft notice immediately" })
  publish(@Param("noticeId") id: string, @Body() input: NoticeConcurrencyInput) { return this.notices.publish(id, input); }

  @Post(":noticeId/withdraw")
  @RequireAccess({ permissions: ["communications.notice.withdraw"] })
  @ApiOperation({ summary: "Withdraw a published or scheduled notice" })
  withdraw(@Param("noticeId") id: string, @Body() input: NoticeConcurrencyInput) { return this.notices.withdraw(id, input); }
}
