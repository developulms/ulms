import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CreateFeeScheduleInput, FeeScheduleLifecycleInput } from "./fee-schedule.types";
import { FeeScheduleService } from "./fee-schedule.service";
@ApiTags("finance")
@Controller("finance/fee-schedules")
export class FeeScheduleController {
  constructor(private readonly schedules:FeeScheduleService){}
  @Get() @RequireAccess({permissions:["finance.fee-schedule.read"]})
  @ApiOperation({summary:"List fee schedules in the authenticated institution"})
  list(@Query("programId") programId?:string,@Query("status") status?:string,@Query("limit") limit?:string){return this.schedules.list({programId,status,limit});}
  @Post() @RequireAccess({permissions:["finance.fee-schedule.create"]})
  @ApiOperation({summary:"Create a version-one draft fee schedule"})
  create(@Body() input:CreateFeeScheduleInput){return this.schedules.create(input);}
  @Post(":scheduleId/publish") @RequireAccess({permissions:["finance.fee-schedule.publish"]})
  @ApiOperation({summary:"Publish a draft fee schedule with independent approval"})
  publish(@Param("scheduleId") id:string,@Body() input:FeeScheduleLifecycleInput){return this.schedules.publish(id,input);}
  @Post(":scheduleId/retire") @RequireAccess({permissions:["finance.fee-schedule.retire"]})
  @ApiOperation({summary:"Retire a published fee schedule"})
  retire(@Param("scheduleId") id:string,@Body() input:FeeScheduleLifecycleInput){return this.schedules.retire(id,input);}
}
