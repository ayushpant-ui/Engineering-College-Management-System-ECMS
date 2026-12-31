import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import { ApplicationsService } from "./applications.service";
import { SubmitApplicationDto, UpdateApplicationDto } from "./dto/application.dto";

type StudentRequest = { student?: { id: number | string }; user?: { id: number | string } };

// The student's side of the exam form.
//
// TO FINISH: attach the guard your student routes already use, for example
//     @UseGuards(YourStudentGuard)
// and make sure the student id from the token ends up on the request. Adjust the property
// name in studentId() (req.student or req.user) to match your guard.
// Until a guard sets it, every call returns 401, so these routes can never act for the wrong student.
@Controller("student")
export class StudentApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  // GET /student/exams/:examId/application-options
  // (can the student apply? their subjects, the back papers they may choose, the fees)
  @Get("exams/:examId/application-options")
  options(@Req() req: StudentRequest, @Param("examId", ParseIntPipe) examId: number) {
    return this.applications.getOptions(this.studentId(req), examId);
  }

  // POST /student/exams/:examId/applications   body { phone, backPaperSubjectIds }
  @Post("exams/:examId/applications")
  submit(@Req() req: StudentRequest, @Param("examId", ParseIntPipe) examId: number, @Body() dto: SubmitApplicationDto) {
    return this.applications.submit(this.studentId(req), examId, dto);
  }

  // GET /student/applications
  @Get("applications")
  list(@Req() req: StudentRequest) {
    return this.applications.list(this.studentId(req));
  }

  // GET /student/applications/:id
  @Get("applications/:id")
  getOne(@Req() req: StudentRequest, @Param("id") id: string) {
    return this.applications.getOne(this.studentId(req), id);
  }

  // PATCH /student/applications/:id   (correct a pending form, or resubmit a rejected one)
  @Patch("applications/:id")
  update(@Req() req: StudentRequest, @Param("id") id: string, @Body() dto: UpdateApplicationDto) {
    return this.applications.update(this.studentId(req), id, dto);
  }

  // DELETE /student/applications/:id   (withdraw; only while no payment exists)
  @Delete("applications/:id")
  withdraw(@Req() req: StudentRequest, @Param("id") id: string) {
    return this.applications.withdraw(this.studentId(req), id);
  }

  private studentId(req: StudentRequest) {
    const id = Number(req.student?.id ?? req.user?.id);
    if (!Number.isInteger(id)) throw new UnauthorizedException();
    return id;
  }
}