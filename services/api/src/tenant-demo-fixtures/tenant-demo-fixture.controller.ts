import { Controller, ForbiddenException, Get, Header, Param, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { TenantDemoFixtureService } from "./tenant-demo-fixture.service";

@ApiTags("tenant-demo-fixtures")
@Controller("tenant/demo-fixtures")
export class TenantDemoFixtureController {
  constructor(private readonly fixtures: TenantDemoFixtureService) {}

  @Get(":datasetId")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @RequireAccess({ permissions: ["demo_data.consume"] })
  @ApiOperation({ summary: "Consume a MAC-approved synthetic dataset within the verified active tenant" })
  async consume(
    @Param("datasetId") datasetId: string,
    @Req() request: { id?: string }
  ) {
    const dataset = await this.fixtures.consume(datasetId, request.id);
    if (!dataset) {
      throw new ForbiddenException("The requested demo fixture is unavailable or not authorized.");
    }
    return dataset;
  }
}
