import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AnnouncementsController } from "./announcements.controller";
import { AnnouncementsService } from "./announcements.service";
import { WordPressV1AnnouncementsController } from "../integrations/wordpress/v1-announcements.controller";

@Module({ imports: [MongoModule, TenantContextModule, OutboxModule], controllers: [AnnouncementsController, WordPressV1AnnouncementsController], providers: [AnnouncementsService] })
export class AnnouncementsModule {}
