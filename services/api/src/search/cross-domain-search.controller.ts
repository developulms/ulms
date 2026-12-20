import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { CrossDomainSearchService } from "./cross-domain-search.service";

@ApiTags("cross-domain-search")
@Controller("search")
export class CrossDomainSearchController {
  constructor(private readonly searchService: CrossDomainSearchService) {}

  @Get()
  @ApiOperation({
    summary: "Search authorized records across active ULMS domains",
    description: "Search is tenant-scoped and each domain is queried only when the authenticated principal holds that domain's read permission. Draft notices and unpublished learning content are not returned."
  })
  search(@Query("query") query?: string, @Query("limit") limit?: string) {
    return this.searchService.search(query, limit);
  }
}
