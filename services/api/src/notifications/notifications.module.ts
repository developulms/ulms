import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { CommunicationPreferencesController } from "../communications/communication-preferences.controller";
import { CommunicationPreferencesService } from "../communications/communication-preferences.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [NotificationsController, CommunicationPreferencesController],
  providers: [NotificationsService, CommunicationPreferencesService]
})
export class NotificationsModule {}
