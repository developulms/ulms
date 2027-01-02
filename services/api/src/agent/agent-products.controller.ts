import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { listAgentProductCapabilities } from "./agent-product-profiles";

@ApiTags("agent")
@Controller("agent/products")
export class AgentProductsController {
  @Get()
  @ApiOperation({ summary: "List registered ULMS AI products and their server-authorized read-only tool IDs" })
  list() {
    return listAgentProductCapabilities();
  }
}
