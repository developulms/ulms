import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { NotificationsService } from "./notifications.service";
import { CreateNotificationInput, UpdateNotificationPreferencesInput } from "./notifications.types";

@ApiTags("notifications")
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get("me")
  @RequireAccess({ permissions: ["communications.notification.read"] })
  @ApiOperation({ summary: "List a bounded page of the authenticated user's notifications in the active institution" })
  listMine(@Query("limit") limit?: string, @Query("cursor") cursor?: string) {
    return this.notifications.listMine(limit, cursor);
  }

  @Get("me/preferences")
  @ApiOperation({ summary: "Read the authenticated user's own notification category preferences" })
  getMyPreferences() {
    return this.notifications.getMyPreferences();
  }

  @Patch("me/preferences")
  @ApiOperation({ summary: "Update the authenticated user's own notification category preferences" })
  updateMyPreferences(@Body() input: UpdateNotificationPreferencesInput) {
    return this.notifications.updateMyPreferences(input);
  }

  @Post()
  @RequireAccess({ permissions: ["communications.notification.send"] })
  @ApiOperation({ summary: "Create a tenant-scoped in-app notification for an active institution member" })
  create(@Body() input: CreateNotificationInput) {
    return this.notifications.create(input);
  }

  @Patch("me/:notificationId/read")
  @RequireAccess({ permissions: ["communications.notification.read"] })
  @ApiOperation({ summary: "Mark one of the authenticated user's notifications as read" })
  markRead(@Param("notificationId") notificationId: string) {
    return this.notifications.markRead(notificationId);
  }
}
