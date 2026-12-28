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
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AdminGuard } from "@/adminauth/admin.guard";
import { CreateExamDto, UpdateExamDto } from "./dto/exam.dto";
import { ListExamsQueryDto } from "./dto/list-exams.query";
import { SetScheduleDto } from "./dto/schedule.dto";
import { ExamsService } from "./exams.service";

type AdminRequest = { admin: { id: number } };

// Every route here needs a valid ADMIN token.
@Controller("admin/exams")
@UseGuards(AdminGuard)
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  // GET /admin/exams?examPeriodId=&departmentId=&semester=&examType=&isPublished=
  @Get()
  list(@Query() query: ListExamsQueryDto) {
    return this.examsService.list(query);
  }

  // POST /admin/exams
  @Post()
  create(@Body() dto: CreateExamDto, @Req() req: AdminRequest) {
    return this.examsService.create(dto, req.admin.id);
  }

  // GET /admin/exams/:id  (the exam, its application counts and its timetable)
  @Get(":id")
  getDetail(@Param("id", ParseIntPipe) id: number) {
    return this.examsService.getDetail(id);
  }

  // PATCH /admin/exams/:id
  @Patch(":id")
  update(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateExamDto, @Req() req: AdminRequest) {
    return this.examsService.update(id, dto, req.admin.id);
  }

  // DELETE /admin/exams/:id
  @Delete(":id")
  remove(@Param("id", ParseIntPipe) id: number, @Req() req: AdminRequest) {
    return this.examsService.remove(id, req.admin.id);
  }

  // ── Timetable ──

  // GET /admin/exams/:id/subjects  (subjects the timetable may use)
  @Get(":id/subjects")
  candidateSubjects(@Param("id", ParseIntPipe) id: number) {
    return this.examsService.candidateSubjects(id);
  }

  // PUT /admin/exams/:id/schedule  (replaces the whole timetable)
  @Put(":id/schedule")
  setSchedule(@Param("id", ParseIntPipe) id: number, @Body() dto: SetScheduleDto, @Req() req: AdminRequest) {
    return this.examsService.setSchedule(id, dto, req.admin.id);
  }

  // ── Visibility ──

  // POST /admin/exams/:id/publish  (students can see the exam and fill its form)
  @Post(":id/publish")
  publish(@Param("id", ParseIntPipe) id: number, @Req() req: AdminRequest) {
    return this.examsService.publish(id, req.admin.id);
  }

  // POST /admin/exams/:id/unpublish
  @Post(":id/unpublish")
  unpublish(@Param("id", ParseIntPipe) id: number, @Req() req: AdminRequest) {
    return this.examsService.unpublish(id, req.admin.id);
  }

  // ── Admit cards ──

  // POST /admin/exams/:id/admit-cards/release
  @Post(":id/admit-cards/release")
  releaseAdmitCards(@Param("id", ParseIntPipe) id: number, @Req() req: AdminRequest) {
    return this.examsService.releaseAdmitCards(id, req.admin.id);
  }

  // POST /admin/exams/:id/admit-cards/hide
  @Post(":id/admit-cards/hide")
  hideAdmitCards(@Param("id", ParseIntPipe) id: number, @Req() req: AdminRequest) {
    return this.examsService.hideAdmitCards(id, req.admin.id);
  }
}