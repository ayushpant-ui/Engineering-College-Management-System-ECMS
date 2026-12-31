import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AdminGuard } from "@/adminauth/admin.guard";
import { ApplicationReviewService } from "./application-review.service";
import { BulkApproveDto, RejectApplicationDto } from "./dto/application.dto";
import { ListApplicationsQueryDto } from "./dto/list-applications.query";

type AdminRequest = { admin: { id: number } };

// Every route here needs a valid ADMIN token.
@Controller("admin")
@UseGuards(AdminGuard)
export class AdminApplicationsController {
  constructor(private readonly review: ApplicationReviewService) {}

  // GET /admin/exams/:examId/applications?status=&paid=&search=&page=&limit=
  @Get("exams/:examId/applications")
  list(@Param("examId", ParseIntPipe) examId: number, @Query() query: ListApplicationsQueryDto) {
    return this.review.listForExam(examId, query);
  }

  // POST /admin/exams/:examId/applications/approve-many   body { ids: [...] }
  @Post("exams/:examId/applications/approve-many")
  approveMany(@Param("examId", ParseIntPipe) examId: number, @Body() dto: BulkApproveDto, @Req() req: AdminRequest) {
    return this.review.approveMany(examId, dto.ids, req.admin.id);
  }

  // GET /admin/applications/:id
  @Get("applications/:id")
  getOne(@Param("id") id: string) {
    return this.review.getOne(id);
  }

  // POST /admin/applications/:id/approve
  @Post("applications/:id/approve")
  approve(@Param("id") id: string, @Req() req: AdminRequest) {
    return this.review.approve(id, req.admin.id);
  }

  // POST /admin/applications/:id/reject   body { remark }
  @Post("applications/:id/reject")
  reject(@Param("id") id: string, @Body() dto: RejectApplicationDto, @Req() req: AdminRequest) {
    return this.review.reject(id, req.admin.id, dto.remark);
  }
}