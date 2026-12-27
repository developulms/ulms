import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CreateLibraryDigitalResourceInput } from "./library-digital.types";
import { LibraryDigitalService } from "./library-digital.service";

@ApiTags("library-digital-resources")
@Controller("library/digital-resources")
export class LibraryDigitalController {
  constructor(private readonly digital: LibraryDigitalService) {}
  @Get()
  @RequireAccess({permissions:["library.digital-resource.read"]})
  @ApiOperation({summary:"List tenant-owned digital library resources"})
  list(@Query("catalogRecordId") catalogRecordId?:string,@Query("query") query?:string,@Query("limit") limit?:string) {
    return this.digital.list({catalogRecordId,query,limit});
  }
  @Get("available")
  @RequireAccess({permissions:["library.digital-resource.access"]})
  @ApiOperation({summary:"List digital resources available to the authenticated tenant role"})
  listAvailable(@Query("limit") limit?:string) { return this.digital.listAvailable(limit); }
  @Post()
  @RequireAccess({permissions:["library.digital-resource.manage"]})
  @ApiOperation({summary:"Register a licensed digital resource against a digital catalog record"})
  create(@Body() input:CreateLibraryDigitalResourceInput) { return this.digital.create(input); }
}
