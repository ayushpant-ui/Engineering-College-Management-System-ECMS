import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import { AdminGuard } from "@/adminauth/admin.guard";
import { CurriculaService } from "./curricula.service";
import { AssignCohortCurriculumDto } from "./dto/cohort.dto";
import { AddCurriculumSubjectDto, CreateCurriculumDto, UpdateCurriculumDto } from "./dto/curriculum.dto";

// Every route here needs a valid ADMIN token.
@Controller("admin/curricula")
@UseGuards(AdminGuard)
export class CurriculaController {
  constructor(private readonly curriculaService: CurriculaService) {}

  // ── Cohort assignments. These fixed paths MUST come before the ":id" routes below ──

  // GET /admin/curricula/cohorts
  @Get("cohorts")
  listCohorts() {
    return this.curriculaService.listCohorts();
  }

  // PUT /admin/curricula/cohorts   body { departmentId, academicYearId, curriculumId }
  @Put("cohorts")
  assignCohort(@Body() dto: AssignCohortCurriculumDto) {
    return this.curriculaService.assignCohort(dto);
  }

  // DELETE /admin/curricula/cohorts/:id
  @Delete("cohorts/:id")
  removeCohort(@Param("id", ParseIntPipe) id: number) {
    return this.curriculaService.removeCohort(id);
  }

  // ── Curricula ──

  // GET /admin/curricula
  @Get()
  list() {
    return this.curriculaService.list();
  }

  // POST /admin/curricula
  @Post()
  create(@Body() dto: CreateCurriculumDto) {
    return this.curriculaService.create(dto);
  }

  // GET /admin/curricula/:id  (the curriculum and all its subjects)
  @Get(":id")
  getDetail(@Param("id", ParseIntPipe) id: number) {
    return this.curriculaService.getDetail(id);
  }

  // PATCH /admin/curricula/:id  (name and version only)
  @Patch(":id")
  update(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateCurriculumDto) {
    return this.curriculaService.update(id, dto);
  }

  // DELETE /admin/curricula/:id
  @Delete(":id")
  remove(@Param("id", ParseIntPipe) id: number) {
    return this.curriculaService.remove(id);
  }

  // POST /admin/curricula/:id/subjects  (place a subject in a semester)
  @Post(":id/subjects")
  addSubject(@Param("id", ParseIntPipe) id: number, @Body() dto: AddCurriculumSubjectDto) {
    return this.curriculaService.addSubject(id, dto);
  }
}