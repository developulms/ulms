import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { FeeScheduleController } from "./fee-schedule.controller";
import { FeeScheduleService } from "./fee-schedule.service";
@Module({imports:[MongoModule,TenantContextModule,OutboxModule],controllers:[FeeScheduleController],providers:[FeeScheduleService],exports:[FeeScheduleService]})
export class FinanceModule {}
