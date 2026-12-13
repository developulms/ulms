import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { PlatformAdminGrantInventoryController } from "./platform-admin-grant-inventory.controller";
import { PlatformAdminGrantInventoryRepository } from "./platform-admin-grant-inventory.repository";
import { PlatformAdminGrantInventoryService } from "./platform-admin-grant-inventory.service";

@Module({
  imports: [MongoModule],
  controllers: [PlatformAdminGrantInventoryController],
  providers: [PlatformAdminGrantInventoryRepository, PlatformAdminGrantInventoryService]
})
export class PlatformAdminModule {}
