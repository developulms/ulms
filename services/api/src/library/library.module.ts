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
import { LibraryHoldController } from "./library-hold.controller";
import { LibraryHoldService } from "./library-hold.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [LibraryController, LibraryDigitalController, LibraryLoanController, LibraryHoldController],
  providers: [LibraryService, LibraryDigitalService, LibraryLoanService, LibraryHoldService],
  exports: [LibraryService, LibraryDigitalService, LibraryLoanService, LibraryHoldService]
})
export class LibraryModule {}
