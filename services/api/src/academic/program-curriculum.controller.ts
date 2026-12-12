import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { ProgramCurriculumService } from "./program-curriculum.service";
import {
  ArchiveAcademicProgramInput,
  CreateAcademicCurriculumInput,
  CreateAcademicProgramInput,
  CurriculumLifecycleInput,
  RetireAcademicCurriculumInput,
  UpdateAcademicCurriculumInput,
  UpdateAcademicProgramInput
} from "./program-curriculum.types";

@ApiTags("academic-programs")
@Controller("academic/programs")
export class ProgramCurriculumController {
  constructor(private readonly programs: ProgramCurriculumService) {}

  @Get()
  @RequireAccess({ permissions: ["academic.program.read"] })
  @ApiOperation({ summary: "List tenant academic programs" })
  @ApiQuery({ name: "status", required: false, enum: ["all", "draft", "active", "archived"] })
  @ApiQuery({ name: "limit", required: false, type: Number })
  list(@Query("status") status?: string, @Query("limit") limit?: string) {
    return this.programs.listPrograms(status ?? "all", limit === undefined ? 100 : Number(limit));
  }

  @Post()
  @RequireAccess({ permissions: ["academic.program.create"] })
  @ApiOperation({ summary: "Create a draft academic program" })
  create(@Body() input: CreateAcademicProgramInput) {
    return this.programs.createProgram(input);
  }

  @Get(":programId")
  @RequireAccess({ permissions: ["academic.program.read"] })
  @ApiOperation({ summary: "Read one tenant academic program" })
  get(@Param("programId") programId: string) {
    return this.programs.getProgram(programId);
  }

  @Patch(":programId")
  @RequireAccess({ permissions: ["academic.program.update"] })
  @ApiOperation({ summary: "Update a draft academic program with optimistic concurrency" })
  update(@Param("programId") programId: string, @Body() input: UpdateAcademicProgramInput) {
    return this.programs.updateProgram(programId, input);
  }

  @Post(":programId/activate")
  @RequireAccess({ permissions: ["academic.program.activate"] })
  @ApiOperation({ summary: "Activate a draft program after revalidating its academic department" })
  activate(@Param("programId") programId: string, @Body() input: CurriculumLifecycleInput) {
    return this.programs.activateProgram(programId, input);
  }

  @Post(":programId/archive")
  @RequireAccess({ permissions: ["academic.program.archive"] })
  @ApiOperation({ summary: "Archive an active program after all draft and published curricula are retired" })
  archive(@Param("programId") programId: string, @Body() input: ArchiveAcademicProgramInput) {
    return this.programs.archiveProgram(programId, input);
  }

  @Get(":programId/curricula")
  @RequireAccess({ permissions: ["academic.curriculum.read"] })
  @ApiOperation({ summary: "List versioned curriculum records for a program" })
  @ApiQuery({ name: "status", required: false, enum: ["all", "draft", "published", "retired"] })
  @ApiQuery({ name: "limit", required: false, type: Number })
  listCurricula(@Param("programId") programId: string, @Query("status") status?: string, @Query("limit") limit?: string) {
    return this.programs.listCurricula(programId, status ?? "all", limit === undefined ? 100 : Number(limit));
  }

  @Post(":programId/curricula")
  @RequireAccess({ permissions: ["academic.curriculum.create"] })
  @ApiOperation({ summary: "Create a draft curriculum version with course and credit snapshots" })
  createCurriculum(@Param("programId") programId: string, @Body() input: CreateAcademicCurriculumInput) {
    return this.programs.createCurriculum(programId, input);
  }

  @Patch(":programId/curricula/:curriculumId")
  @RequireAccess({ permissions: ["academic.curriculum.update"] })
  @ApiOperation({ summary: "Update a draft curriculum version with optimistic concurrency" })
  updateCurriculum(
    @Param("programId") programId: string,
    @Param("curriculumId") curriculumId: string,
    @Body() input: UpdateAcademicCurriculumInput
  ) {
    return this.programs.updateCurriculum(programId, curriculumId, input);
  }

  @Post(":programId/curricula/:curriculumId/publish")
  @RequireAccess({ permissions: ["academic.curriculum.publish"] })
  @ApiOperation({ summary: "Publish an immutable curriculum version for a valid published academic term" })
  publishCurriculum(
    @Param("programId") programId: string,
    @Param("curriculumId") curriculumId: string,
    @Body() input: CurriculumLifecycleInput
  ) {
    return this.programs.publishCurriculum(programId, curriculumId, input);
  }

  @Post(":programId/curricula/:curriculumId/retire")
  @RequireAccess({ permissions: ["academic.curriculum.retire"] })
  @ApiOperation({ summary: "Retire a published curriculum version with a mandatory reason" })
  retireCurriculum(
    @Param("programId") programId: string,
    @Param("curriculumId") curriculumId: string,
    @Body() input: RetireAcademicCurriculumInput
  ) {
    return this.programs.retireCurriculum(programId, curriculumId, input);
  }
}
