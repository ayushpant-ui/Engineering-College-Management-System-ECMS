import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { AdminGuard } from "@/adminauth/admin.guard";
import { ExamPeriodDto } from "./dto/exam-period.dto";
import { ExamPeriodsService } from "./exam-periods.service";

// Every route here needs a valid ADMIN token.
@Controller("admin/exam-periods")
@UseGuards(AdminGuard)
export class ExamPeriodsController {
  constructor(private readonly periods: ExamPeriodsService) {}

  @Get()
  list() {
    return this.periods.list();
  }

  @Post()
  create(@Body() dto: ExamPeriodDto) {
    return this.periods.create(dto);
  }

  @Patch(":id")
  update(@Param("id", ParseIntPipe) id: number, @Body() dto: ExamPeriodDto) {
    return this.periods.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id", ParseIntPipe) id: number) {
    return this.periods.remove(id);
  }
}