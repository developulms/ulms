import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import {
  CreateCommunicationTemplateInput,
  CreateCommunicationTemplateVersionInput,
  PublishCommunicationTemplateVersionInput
} from "./templates.types";
import { CommunicationTemplatesService } from "./templates.service";

@ApiTags("communications-templates")
@Controller("communications/templates")
export class CommunicationTemplatesController {
  constructor(private readonly templates: CommunicationTemplatesService) {}

  @Get()
  @RequireAccess({ permissions: ["communications.template.read"] })
  @ApiOperation({ summary: "List active tenant communication templates" })
  list() { return this.templates.list(); }

  @Post()
  @RequireAccess({ permissions: ["communications.template.manage"] })
  @ApiOperation({ summary: "Create a tenant communication template with its first draft version" })
  create(@Body() input: CreateCommunicationTemplateInput) { return this.templates.create(input); }

  @Get(":templateId/versions")
  @RequireAccess({ permissions: ["communications.template.read"] })
  @ApiOperation({ summary: "List immutable communication template version history" })
  versions(@Param("templateId") id: string) { return this.templates.listVersions(id); }

  @Post(":templateId/versions")
  @RequireAccess({ permissions: ["communications.template.manage"] })
  @ApiOperation({ summary: "Create a new draft template version" })
  createVersion(@Param("templateId") id: string, @Body() input: CreateCommunicationTemplateVersionInput) {
    return this.templates.createVersion(id, input);
  }

  @Post(":templateId/versions/:version/publish")
  @RequireAccess({ permissions: ["communications.template.publish"] })
  @ApiOperation({ summary: "Publish a draft template version" })
  publishVersion(@Param("templateId") id: string, @Param("version") version: string, @Body() input: PublishCommunicationTemplateVersionInput) {
    const versionNumber = /^(?:[1-9]\d{0,3})$/.test(version) ? Number(version) : NaN;
    return this.templates.publishVersion(id, versionNumber, input);
  }
}
