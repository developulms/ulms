import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AppendStudentLedgerInput, StudentAccountLedgerService } from "./student-account-ledger.service";

@ApiTags("finance")
@Controller("finance/student-ledgers")
export class StudentAccountLedgerController {
  constructor(private readonly ledgers:StudentAccountLedgerService){}
  @Get() @RequireAccess({permissions:["finance.student-ledger.read"]})
  @ApiOperation({summary:"List student account ledgers in the authenticated institution"})
  list(@Query("limit") limit?:string){return this.ledgers.list({limit});}
  @Get(":accountId") @RequireAccess({permissions:["finance.student-ledger.read"]})
  @ApiOperation({summary:"Read one tenant-scoped student account ledger"})
  get(@Param("accountId") accountId:string){return this.ledgers.get(accountId);}
  @Post(":accountId/entries") @RequireAccess({permissions:["finance.student-ledger.append"]})
  @ApiOperation({summary:"Append an immutable student account ledger entry"})
  append(@Param("accountId") accountId:string,@Body() input:AppendStudentLedgerInput){return this.ledgers.append(accountId,input);}
}
