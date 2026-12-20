import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { NoticesController } from "./notices.controller";
import { NoticesService } from "./notices.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [NotificationsController, NoticesController],
  providers: [NotificationsService, NoticesService]
})
export class NotificationsModule {}
