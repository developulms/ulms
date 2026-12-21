import { Body, Controller, Get, Put } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CommunicationPreferencesService, UpdateCommunicationPreferencesInput } from "./communication-preferences.service";

@ApiTags("communication-preferences")
@Controller("notifications/preferences")
export class CommunicationPreferencesController {
  constructor(private readonly preferences: CommunicationPreferencesService) {}

  @Get("me")
  @RequireAccess({ permissions: ["communications.preference.read"] })
  @ApiOperation({ summary: "Read the authenticated user's communication preferences in the active tenant" })
  getMine() {
    return this.preferences.getMine();
  }

  @Put("me")
  @RequireAccess({ permissions: ["communications.preference.update"] })
  @ApiOperation({ summary: "Update the authenticated user's channel and category preferences with optimistic concurrency" })
  updateMine(@Body() input: UpdateCommunicationPreferencesInput) {
    return this.preferences.updateMine(input);
  }
}
