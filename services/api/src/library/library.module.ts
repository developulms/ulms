import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { LibraryController } from "./library.controller";
import { LibraryService } from "./library.service";
import { LibraryDigitalController } from "./library-digital.controller";
import { LibraryDigitalService } from "./library-digital.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [LibraryController, LibraryDigitalController],
  providers: [LibraryService, LibraryDigitalService],
  exports: [LibraryService, LibraryDigitalService]
})
export class LibraryModule {}
