import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { LibraryLoanMutationInput } from "./library-loan.types";
import { LibraryLoanService } from "./library-loan.service";

@ApiTags("library circulation")
@Controller("library/loans")
export class LibraryLoanController {
  constructor(private readonly loans: LibraryLoanService) {}

  @Get("me")
  @RequireAccess({ permissions: ["library.loan.read"] })
  @ApiOperation({ summary: "List loans belonging to the authenticated subject in the active tenant" })
  listMine(@Query("limit") limit?: string) {
    return this.loans.listMine(limit);
  }

  @Post("checkout")
  @RequireAccess({ permissions: ["library.loan.checkout"] })
  @ApiOperation({ summary: "Check out an active physical catalog item to the authenticated subject" })
  checkout(@Body() input: { catalogRecordId: string }) {
    return this.loans.checkout(input?.catalogRecordId);
  }

  @Post(":id/renew")
  @RequireAccess({ permissions: ["library.loan.renew"] })
  @ApiOperation({ summary: "Renew an eligible loan with optimistic concurrency" })
  renew(@Param("id") id: string, @Body() input: LibraryLoanMutationInput) {
    return this.loans.renew(id, input);
  }

  @Post(":id/return")
  @ApiOperation({ summary: "Return an active loan owned by the subject or managed by an authorized librarian" })
  returnLoan(@Param("id") id: string, @Body() input: LibraryLoanMutationInput) {
    return this.loans.returnLoan(id, input);
  }
}
