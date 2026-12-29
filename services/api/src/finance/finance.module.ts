import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { FeeScheduleController } from "./fee-schedule.controller";
import { FeeScheduleService } from "./fee-schedule.service";
import { StudentAccountLedgerController } from "./student-account-ledger.controller";
import { StudentAccountLedgerService } from "./student-account-ledger.service";
@Module({imports:[MongoModule,TenantContextModule,OutboxModule],controllers:[FeeScheduleController,StudentAccountLedgerController],providers:[FeeScheduleService,StudentAccountLedgerService],exports:[FeeScheduleService,StudentAccountLedgerService]})
export class FinanceModule {}
