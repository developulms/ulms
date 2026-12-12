import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AcademicCurriculumService } from "./curriculum.service";
import { CreateCurriculumInput, CurriculumLifecycleInput, RetireCurriculumInput, UpdateCurriculumInput } from "./curriculum.types";

@ApiTags("academic-curricula")
@Controller("academic/programs/:programId/curricula")
export class AcademicCurriculumController {
  constructor(private readonly curricula: AcademicCurriculumService) {}

  @Get()
  @RequireAccess({ permissions: ["academic.curriculum.read"] })
  @ApiOperation({ summary: "List immutable curriculum versions for a tenant academic programme" })
  list(@Param("programId") programId: string) {
    return this.curricula.list(programId);
  }

  @Post()
  @RequireAccess({ permissions: ["academic.curriculum.create"] })
  @ApiOperation({ summary: "Create a draft curriculum version for a registered academic programme" })
  create(@Param("programId") programId: string, @Body() input: CreateCurriculumInput) {
    return this.curricula.create(programId, input);
  }

  @Patch(":curriculumId")
  @RequireAccess({ permissions: ["academic.curriculum.update"] })
  @ApiOperation({ summary: "Update a draft curriculum version using optimistic concurrency" })
  update(@Param("programId") programId: string, @Param("curriculumId") curriculumId: string, @Body() input: UpdateCurriculumInput) {
    return this.curricula.update(programId, curriculumId, input);
  }

  @Post(":curriculumId/publish")
  @RequireAccess({ permissions: ["academic.curriculum.publish"] })
  @ApiOperation({ summary: "Publish a validated curriculum version" })
  publish(@Param("programId") programId: string, @Param("curriculumId") curriculumId: string, @Body() input: CurriculumLifecycleInput) {
    return this.curricula.publish(programId, curriculumId, input);
  }

  @Post(":curriculumId/retire")
  @RequireAccess({ permissions: ["academic.curriculum.retire"] })
  @ApiOperation({ summary: "Retire a published curriculum version with a reason" })
  retire(@Param("programId") programId: string, @Param("curriculumId") curriculumId: string, @Body() input: RetireCurriculumInput) {
    return this.curricula.retire(programId, curriculumId, input);
  }
}
