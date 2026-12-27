import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AnnouncementsController } from "./announcements.controller";
import { AnnouncementsService } from "./announcements.service";
import { AnnouncementAudienceResolver } from "./announcement-audience-resolver";

@Module({ imports: [MongoModule, TenantContextModule, OutboxModule], controllers: [AnnouncementsController], providers: [AnnouncementsService, AnnouncementAudienceResolver] })
export class AnnouncementsModule {}
