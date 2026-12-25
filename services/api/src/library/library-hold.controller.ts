import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { LibraryHoldService } from "./library-hold.service";

@ApiTags("library reservations")
@Controller("library/holds")
export class LibraryHoldController {
  constructor(private readonly holds: LibraryHoldService) {}

  @Get("me")
  @RequireAccess({ permissions: ["library.hold.read"] })
  @ApiOperation({ summary: "List reservations belonging to the authenticated subject in the active tenant" })
  listMine(@Query("limit") limit?: string) {
    return this.holds.listMine(limit);
  }

  @Post()
  @RequireAccess({ permissions: ["library.hold.create"] })
  @ApiOperation({ summary: "Place a hold on an active physical catalog item" })
  place(@Body() input: { catalogRecordId: string }) {
    return this.holds.place(input?.catalogRecordId);
  }

  @Post(":id/cancel")
  @RequireAccess({ permissions: ["library.hold.cancel"] })
  @ApiOperation({ summary: "Cancel a queued or ready hold belonging to the authenticated subject" })
  cancel(@Param("id") id: string) {
    return this.holds.cancel(id);
  }
}
