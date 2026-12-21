import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CreateLibraryCatalogRecordInput } from "./library.types";
import { LibraryService } from "./library.service";

@ApiTags("library")
@Controller("library/catalog")
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get()
  @RequireAccess({ permissions: ["library.catalog.read"] })
  @ApiOperation({ summary: "Search active catalog records within the current tenant" })
  list(@Query("query") query?: string, @Query("materialType") materialType?: string, @Query("limit") limit?: string) {
    return this.library.list({ query, materialType, limit });
  }

  @Post()
  @RequireAccess({ permissions: ["library.catalog.create"] })
  @ApiOperation({ summary: "Create a tenant-owned library catalog record" })
  create(@Body() input: CreateLibraryCatalogRecordInput) {
    return this.library.create(input);
  }
}
