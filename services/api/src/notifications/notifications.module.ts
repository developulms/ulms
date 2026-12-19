import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [NotificationsController],
  providers: [NotificationsService]
})
export class NotificationsModule {}
