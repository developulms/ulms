import { Controller, Get, Header, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { ActivityService } from "./activity.service";

@ApiTags("activity")
@Controller("activity")
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  // This is self-service activity: the global tenant guard verifies membership,
  // and the service query binds every row to the caller subject and active tenant.
  @Get("me")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @RequireAccess({})
  @ApiOperation({
    summary: "Read the authenticated subject's recent activity",
    description: "Returns a bounded, tenant-scoped projection for the current authenticated subject only. Platform audit records and event payloads are never exposed."
  })
  listMine(@Query("limit") limit?: string, @Query("cursor") cursor?: string) {
    return this.activity.listMine(limit, cursor);
  }
}
