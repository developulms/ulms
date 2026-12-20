import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { LibraryController } from "./library.controller";
import { LibraryService } from "./library.service";
import { LibraryDigitalController } from "./library-digital.controller";
import { LibraryDigitalService } from "./library-digital.service";
import { LibraryLoanController } from "./library-loan.controller";
import { LibraryLoanService } from "./library-loan.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [LibraryController, LibraryDigitalController, LibraryLoanController],
  providers: [LibraryService, LibraryDigitalService, LibraryLoanService],
  exports: [LibraryService, LibraryDigitalService, LibraryLoanService]
})
export class LibraryModule {}
